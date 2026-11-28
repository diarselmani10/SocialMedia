import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import BottomNav from "./BottomNav";
import { ComposerProvider } from "../context/ComposerContext";

/** Signed-in app frame: left sidebar (tablet/desktop), page content, bottom tabs (phone). */
export default function Layout() {
  return (
    <ComposerProvider>
      <div className="mx-auto flex max-w-[1280px] justify-center">
        <Sidebar />
        <main className="app-content flex min-w-0 flex-1 justify-center lg:justify-start">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </ComposerProvider>
  );
}
