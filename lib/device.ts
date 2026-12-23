import type { DeviceType } from "@/lib/types";

/**
 * Link-preview fetchers, search crawlers and command-line clients hit redirect
 * URLs without a human scanning them. Counting those would inflate analytics.
 */
const BOT_PATTERN =
  /bot|crawler|spider|crawling|slurp|facebookexternalhit|facebot|embedly|quora link preview|outbrain|pinterest|vkshare|w3c_validator|whatsapp|telegrambot|discordbot|slackbot|skypeuripreview|linkedinbot|twitterbot|googlebot|bingbot|yandex|duckduckbot|baiduspider|lighthouse|pagespeed|pingdom|uptimerobot|statuscake|curl\/|wget\/|python-requests|python-urllib|go-http-client|okhttp|axios\/|node-fetch|headlesschrome|phantomjs|playwright|puppeteer|preview/i;

export function isLikelyBot(userAgent: string): boolean {
  // A missing User-Agent is never a real scan.
  if (!userAgent.trim()) return true;
  return BOT_PATTERN.test(userAgent);
}

export function deviceType(userAgent: string): DeviceType {
  if (!userAgent.trim()) return "Unknown";
  if (/ipad|tablet|playbook|silk/i.test(userAgent)) return "Tablet";
  // Android phones include "Mobile"; tablets generally do not.
  if (/android/i.test(userAgent) && !/mobile/i.test(userAgent)) return "Tablet";
  if (/mobi|iphone|ipod|android|windows phone|opera mini|iemobile/i.test(userAgent)) {
    return "Mobile";
  }
  return "Desktop";
}
