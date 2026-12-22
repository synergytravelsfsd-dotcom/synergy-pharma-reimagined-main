import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { farmClubApi } from "@/lib/farmClub/api";
import { isGa4MeasurementId } from "@/lib/farmClub/reporting";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const AnalyticsBoot = () => {
  const location = useLocation();

  useEffect(() => {
    farmClubApi.analyticsSettings().then((result) => {
      if (!result.ok) return;
      if (result.data.searchConsoleToken) {
        let tag = document.querySelector('meta[name="google-site-verification"]');
        if (!tag) {
          tag = document.createElement("meta");
          tag.setAttribute("name", "google-site-verification");
          document.head.appendChild(tag);
        }
        tag.setAttribute("content", result.data.searchConsoleToken);
      }
      if (isGa4MeasurementId(result.data.ga4MeasurementId) && !document.getElementById("sfc-ga4")) {
        const script = document.createElement("script");
        script.id = "sfc-ga4";
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${result.data.ga4MeasurementId}`;
        document.head.appendChild(script);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function gtag(...args: unknown[]) {
          window.dataLayer?.push(args);
        };
        window.gtag("js", new Date());
        window.gtag("config", result.data.ga4MeasurementId);
      }
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    farmClubApi.trackEvent({
      eventType: "page_view",
      path: location.pathname,
      utmSource: params.get("utm_source") || undefined,
      utmMedium: params.get("utm_medium") || undefined,
      utmCampaign: params.get("utm_campaign") || undefined,
    });
    if (window.gtag) window.gtag("event", "page_view", { page_path: location.pathname });
  }, [location.pathname, location.search]);

  return null;
};

export default AnalyticsBoot;
