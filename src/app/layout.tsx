import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { NavigationLoader } from "@/components/ui/navigation-loader";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LitVibe – Chạm vào văn học, đánh thức sáng tạo", template: "%s · LitVibe" },
  description: "Nền tảng học tập, khám phá, sáng tác và chia sẻ văn học dành cho học sinh lớp 8.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#172D4C",
  width: "device-width",
  initialScale: 1,
};

const DEV_EXT_CLEANUP = `(function(){try{var bad=function(n){return n==='bis_skin_checked'||n==='bis_register'||n==='bis_size'||n==='bis_id'||n.indexOf('__processed_')===0;};var clean=function(el){if(!el||!el.attributes)return;for(var i=el.attributes.length-1;i>=0;i--){var n=el.attributes[i].name;if(bad(n))el.removeAttribute(n);}};var sweep=function(root){var r=root||document;if(r.nodeType===1)clean(r);if(r.querySelectorAll){r.querySelectorAll('[bis_skin_checked],[bis_register],[bis_size],[bis_id]').forEach(clean);}};sweep();document.addEventListener('readystatechange',function(){sweep();});document.addEventListener('DOMContentLoaded',function(){sweep();});var obs=new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==='attributes'){clean(m.target);}else if(m.addedNodes){for(var j=0;j<m.addedNodes.length;j++){if(m.addedNodes[j].nodeType===1)sweep(m.addedNodes[j]);}}}});obs.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['bis_skin_checked','bis_register','bis_size','bis_id']});window.addEventListener('load',function(){sweep();setTimeout(function(){obs.disconnect();},4000);});}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      {process.env.NODE_ENV === "development" && (
        <head>
          <script dangerouslySetInnerHTML={{ __html: DEV_EXT_CLEANUP }} />
        </head>
      )}
      <body suppressHydrationWarning>
        <NavigationLoader />
        {children}
        <Toaster
          position="top-center"
          richColors
          toastOptions={{ style: { fontFamily: "var(--font-sans)", borderRadius: 12 } }}
        />
      </body>
    </html>
  );
}
