import { useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
  DEFAULT_CITY,
  DEFAULT_COUNTRY,
  DEFAULT_DISTANCE_METERS,
  DEFAULT_LAT,
  DEFAULT_LON,
} from "@/core/config";
import { geocodeLocation, reverseGeocodeCoordinates } from "@/core/services";
import { GEOLOCATION_TIMEOUT_MS } from "@/features/map/infrastructure";
import {
  getGeolocationFailureMessage,
  requestCurrentPositionWithRetry,
} from "@/features/location/infrastructure";
import {
  ArrowRightIcon,
  LoaderIcon,
  LocationIcon,
  MyLocationIcon,
} from "@/shared/ui/Icons";
import { usePosterDispatch } from "@/features/poster/ui/PosterContext";
import { useLocationAutocomplete } from "@/features/location/application/useLocationAutocomplete";
import {
  recordRecentLocation,
  useRecentLocations,
} from "@/features/location/application/useRecentLocations";
import { useStartupWindowPref } from "@/features/location/application/useStartupWindowPref";
import LocationSuggestionsDropdown from "./LocationSuggestionsDropdown";
import CampaignIntro from "@/features/campaigns/ui/CampaignIntro";
import {
  getCampaign,
  useActiveCampaign,
} from "@/features/campaigns/application/activeCampaign";
import { useCampaignSwitch } from "@/features/campaigns/application/useCampaignSwitch";
import { isCampaignSeen, markCampaignSeen } from "@/core/services";
import { useAppTheme } from "@/features/appTheme/application/useAppTheme";
import type { SearchResult } from "@/features/location/domain/types";

const CLOSE_ANIMATION_MS = 220;
const DEFAULT_LOCATION_LABEL = "Hanover, Region Hannover, Lower Saxony, Germany";

interface PendingLocation {
  label: string;
  lat: number;
  lon: number;
  city: string;
  country: string;
  continent: string;
}

/** "Hanover" rather than "Hanover, Region Hannover, Lower Saxony, Germany". */
function shortPlaceName(place: SearchResult): string {
  return place.city?.trim() || place.label.split(",")[0].trim() || place.label;
}

interface StartupLocationModalProps {
  onComplete?: () => void;
}

export default function StartupLocationModal({
  onComplete,
}: StartupLocationModalProps) {
  const { t } = useTranslation();
  const { dispatch } = usePosterDispatch();
  const { hidden: windowHidden, setHidden: setWindowHidden } = useStartupWindowPref();
  // A running campaign is announced at the top. Visitors who turned the
  // window off ("Don't show again") see only the announcement, once.
  // Captured once: the announcement stays while its switch is turned off.
  const [campaign] = useState(getCampaign);
  const activeCampaign = useActiveCampaign();
  const { setOn: setCampaignOn } = useCampaignSwitch();
  const campaignSwitch = campaign
    ? {
        isOn: activeCampaign?.id === campaign.id,
        onToggle: (on: boolean) => setCampaignOn(campaign, on),
      }
    : null;
  const [campaignOnly] = useState(
    windowHidden && campaign !== null && !isCampaignSeen(campaign.id),
  );
  // Turned off, nothing to announce: open straight on the last place.
  const [skipWindow] = useState(windowHidden && !campaignOnly);
  const [isOpen, setIsOpen] = useState(!skipWindow);
  const { logo } = useAppTheme();
  const [isClosing, setIsClosing] = useState(false);
  const [locationInput, setLocationInput] = useState("");
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<PendingLocation | null>(null);
  // The picked suggestion backing pendingLocation, if any. Only confirms of an
  // actual suggestion pick are recorded into history — GPS and typed-text
  // geocode fallbacks are not.
  const [pendingSuggestion, setPendingSuggestion] = useState<SearchResult | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const { locationSuggestions, isLocationSearching, clearLocationSuggestions, searchNow } =
    useLocationAutocomplete(locationInput, isInputFocused);
  const { recent, removeRecent, clearRecent } = useRecentLocations();
  // The place picked last time (newest first). Captured once, so editing the
  // history in the dropdown doesn't change what "Continue" opens.
  const [lastPlace] = useState<SearchResult | null>(() => recent[0] ?? null);

  const closeModal = () => {
    if (campaign) markCampaignSeen(campaign.id);
    setIsClosing(true);
    window.setTimeout(() => {
      setIsOpen(false);
      onComplete?.();
    }, CLOSE_ANIMATION_MS);
  };

  const applyResolvedLocation = (location: PendingLocation | null) => {
    if (!location) {
      dispatch({ type: "SET_USER_LOCATION", location: null });
      dispatch({
        type: "SET_FORM_FIELDS",
        resetDisplayNameOverrides: true,
        fields: {
          location: DEFAULT_LOCATION_LABEL,
          latitude: DEFAULT_LAT.toFixed(6),
          longitude: DEFAULT_LON.toFixed(6),
          distance: String(DEFAULT_DISTANCE_METERS),
          displayCity: DEFAULT_CITY,
          displayCountry: DEFAULT_COUNTRY,
          displayContinent: "Europe",
        },
      });
      return;
    }

    dispatch({
      type: "SET_FORM_FIELDS",
      resetDisplayNameOverrides: true,
      fields: {
        location: location.label,
        latitude: location.lat.toFixed(6),
        longitude: location.lon.toFixed(6),
        distance: String(DEFAULT_DISTANCE_METERS),
        displayCity: location.city,
        displayCountry: location.country,
        displayContinent: location.continent,
      },
    });
    dispatch({
      type: "SET_USER_LOCATION",
      location: {
        id: `startup:${location.lat.toFixed(6)},${location.lon.toFixed(6)}`,
        label: location.label,
        city: location.city,
        country: location.country,
        continent: location.continent,
        lat: location.lat,
        lon: location.lon,
      },
    });
  };

  // The app already starts on the last place (see PosterContext), so
  // "Continue" is instant. Skipped window: finish right away.
  useEffect(() => {
    if (skipWindow) onComplete?.();
    // Only once, on open.
  }, []);

  const handleContinue = () => {
    if (lastPlace) recordRecentLocation(lastPlace);
    closeModal();
  };

  const handleUseMyLocation = () => {
    if (isResolving) {
      return;
    }

    setIsResolving(true);
    setErrorMessage("");
    setPendingSuggestion(null);
    void (async () => {
      const positionResult = await requestCurrentPositionWithRetry({
        timeoutMs: GEOLOCATION_TIMEOUT_MS,
        maxAttempts: 2,
      });

      if (positionResult.ok === false) {
        setErrorMessage(
          getGeolocationFailureMessage(positionResult.reason, {
            includeManualFallback: true,
          }),
        );
        setIsResolving(false);
        return;
      }

      const { lat, lon } = positionResult;
      try {
        const resolved = await reverseGeocodeCoordinates(lat, lon);
        const pending: PendingLocation = {
          label:
            String(resolved.label ?? "").trim() ||
            `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
          lat,
          lon,
          city: String(resolved.city ?? "").trim(),
          country: String(resolved.country ?? "").trim(),
          continent: String(resolved.continent ?? "").trim(),
        };
        setPendingLocation(pending);
        setLocationInput(pending.label);
      } catch {
        const label = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
        const pending: PendingLocation = {
          label,
          lat,
          lon,
          city: "",
          country: "",
          continent: "",
        };
        setPendingLocation(pending);
        setLocationInput(label);
      } finally {
        setIsResolving(false);
      }
    })();
  };

  const onSuggestionSelect = (suggestion: SearchResult) => {
    setPendingLocation({
      label: suggestion.label,
      lat: suggestion.lat,
      lon: suggestion.lon,
      city: suggestion.city,
      country: suggestion.country,
      continent: String(suggestion.continent ?? "").trim(),
    });
    setPendingSuggestion(suggestion);
    setLocationInput(suggestion.label);
    setIsInputFocused(false);
    clearLocationSuggestions();
  };

  const handleConfirm = async () => {
    if (isResolving) {
      return;
    }

    setIsResolving(true);
    setErrorMessage("");

    const query = locationInput.trim();
    if (!query) {
      // Nothing typed: keep the last place (already loaded), else the default.
      if (!lastPlace) applyResolvedLocation(null);
      closeModal();
      setIsResolving(false);
      return;
    }

    if (pendingLocation && pendingLocation.label === query) {
      if (pendingSuggestion && pendingSuggestion.label === query) {
        recordRecentLocation(pendingSuggestion);
      }
      applyResolvedLocation(pendingLocation);
      closeModal();
      setIsResolving(false);
      return;
    }

    try {
      const resolved = await geocodeLocation(query);
      applyResolvedLocation({
        label: resolved.label,
        lat: resolved.lat,
        lon: resolved.lon,
        city: resolved.city,
        country: resolved.country,
        continent: String(resolved.continent ?? "").trim(),
      });
      closeModal();
    } catch {
      setErrorMessage(t("location.startup.resolveError"));
    } finally {
      setIsResolving(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  if (campaignOnly && campaign && campaignSwitch) {
    return (
      <div
        className={`startup-location-modal${isClosing ? " is-closing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={campaign.name}
      >
        <div className="startup-location-logo-wrap" aria-hidden="true">
          <img className="startup-location-logo" src={logo} alt="" />
          <p className="startup-location-app-name">Terraink</p>
        </div>
        <div className="startup-location-card is-visible">
          <CampaignIntro campaign={campaign} {...campaignSwitch} />
          <button
            type="button"
            className="startup-location-action startup-location-action--confirm"
            onClick={closeModal}
          >
            {t("location.startup.ok")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`startup-location-modal${isClosing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="startup-location-title"
    >
      <div className="startup-location-logo-wrap" aria-hidden="true">
        <img className="startup-location-logo" src={logo} alt="" />
        <p className="startup-location-app-name">Terraink</p>
      </div>

      <div className="startup-location-card is-visible">
        {campaign && campaignSwitch ? <CampaignIntro campaign={campaign} {...campaignSwitch} /> : null}
        <p className="startup-location-title" id="startup-location-title">
          {t("location.startup.title")}
        </p>
        {lastPlace ? (
          <button
            type="button"
            className="startup-location-action startup-location-action--continue"
            onClick={handleContinue}
            disabled={isResolving}
          >
            <LocationIcon className="startup-location-continue-pin" aria-hidden="true" />
            <span className="startup-location-continue-text">
              <Trans
                i18nKey="location.startup.continueWith"
                values={{ place: shortPlaceName(lastPlace) }}
                components={{ place: <span className="startup-location-place" /> }}
              />
            </span>
            <ArrowRightIcon className="startup-location-continue-arrow" aria-hidden="true" />
          </button>
        ) : null}
        <div className="startup-location-input-wrap">
        <input
          type="text"
          className={`startup-location-input${isLocationSearching ? " is-busy" : ""}`}
          aria-busy={isLocationSearching}
          value={locationInput}
          onChange={(event) => {
            setLocationInput(event.target.value);
            setPendingLocation(null);
            setPendingSuggestion(null);
            // Restore focus state when user types after selecting a suggestion
            // (DOM focus may still be on the input, so onFocus won't re-fire).
            if (!isInputFocused) setIsInputFocused(true);
          }}
          onFocus={() => setIsInputFocused(true)}
          onBlur={() => setTimeout(() => setIsInputFocused(false), 120)}
          onKeyDown={(e) => { if (e.key === "Enter") void searchNow(e.currentTarget.value); }}
          placeholder={t("location.startup.placeholder")}
          autoComplete="off"
        />
        {isLocationSearching ? (
          <span className="startup-location-spinner location-search-icon is-busy" aria-hidden="true">
            <LoaderIcon />
          </span>
        ) : null}
        </div>
        <LocationSuggestionsDropdown
          query={locationInput}
          isFocused={isInputFocused}
          suggestions={locationSuggestions}
          isSearching={isLocationSearching}
          onSelect={onSuggestionSelect}
          recent={recent}
          onRecentSelect={onSuggestionSelect}
          onRecentRemove={removeRecent}
          onClearRecent={clearRecent}
          variant="startup"
        />
        <button
          type="button"
          className="startup-location-action startup-location-action--geo"
          onClick={handleUseMyLocation}
          disabled={isResolving}
        >
          <MyLocationIcon />
          <span>{isResolving ? t("location.startup.locating") : t("location.startup.getMyLocation")}</span>
        </button>
        <button
          type="button"
          className="startup-location-action startup-location-action--confirm"
          onClick={() => void handleConfirm()}
          disabled={isResolving}
        >
          {t("location.startup.ok")}
        </button>
        <label className="startup-location-hide">
          <input
            type="checkbox"
            className="app-checkbox"
            checked={windowHidden}
            onChange={(event) => setWindowHidden(event.target.checked)}
          />
          <span>{t("location.startup.dontShowAgain")}</span>
        </label>
        {errorMessage ? (
          <p className="startup-location-error" role="status">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </div>
  );
}
