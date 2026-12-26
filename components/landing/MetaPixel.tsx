import Script from "next/script";

/**
 * Meta (Facebook) Pixel for PUBLIC marketing pages only: "/", "/demo" and "/booking".
 * Never add it to a layout or to any clinic/app page, those show patient data.
 *
 * Renders nothing unless NEXT_PUBLIC_META_PIXEL_ID is set (digits only).
 * The pages that use it also need the CSP override in next.config.ts.
 */
export default function MetaPixel() {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  if (!pixelId || !/^\d+$/.test(pixelId)) return null;

  // disablePushState: no automatic PageView when the visitor navigates on into the app.
  // autoConfig false: no automatic button-click or form-field collection.
  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState=true;
fbq('set','autoConfig',false,'${pixelId}');
fbq('init','${pixelId}');
fbq('track','PageView');`}
    </Script>
  );
}
