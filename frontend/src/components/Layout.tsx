import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import TopBar from "./TopBar";
import BottomNav from "./BottomNav";
import { ComposerProvider } from "../context/ComposerContext";

/** Signed-in app frame: navy top bar (tablet/desktop), page content, bottom tabs (phone). */
export default function Layout() {
  return (
    <ComposerProvider>
      <TopBar />
      <div className="mx-auto max-w-[1240px] md:px-5">
        <main className="app-content flex min-w-0 justify-center">
          {/* Pages load on demand; show a spinner for the moment that takes. */}
          <Suspense
            fallback={
              <div className="flex w-full justify-center py-24">
                <Loader2 size={24} className="animate-spin text-primary" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
      <BottomNav />
    </ComposerProvider>
  );
}
