/** Banking apps a client can open to pay the deposit. No bank offers a public "pay amount X to Y" link, so we only open the app. */
export type Bank = { id: string; name: string; androidPackage: string; iosUrl: string };

export const BANKS: Bank[] = [
  { id: "alif", name: "Alif", androidPackage: "tj.alif.mobi", iosUrl: "https://apps.apple.com/app/id1331374853" },
  { id: "dc", name: "DC Next", androidPackage: "tj.dc.next1", iosUrl: "https://apps.apple.com/app/id1575124638" },
];

/** Android: launch the installed app, or fall back to its Google Play page. Other platforms: the App Store page. */
export function bankLink(bank: Bank, userAgent: string = typeof navigator === "undefined" ? "" : navigator.userAgent): string {
  if (/android/i.test(userAgent)) {
    const fallback = encodeURIComponent(`https://play.google.com/store/apps/details?id=${bank.androidPackage}`);
    return `intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${bank.androidPackage};S.browser_fallback_url=${fallback};end`;
  }
  return bank.iosUrl;
}
