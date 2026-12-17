import { Outlet } from "react-router-dom";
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
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </ComposerProvider>
  );
}
