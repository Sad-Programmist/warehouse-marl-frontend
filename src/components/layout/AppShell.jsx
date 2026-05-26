import React, { useEffect, useState } from "react";

import Sidebar from "./Sidebar";

const SIDEBAR_STORAGE_KEY = "warehouse-rl-sidebar-collapsed";

function readInitialSidebarState() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch (error) {
    return false;
  }
}

export default function AppShell({ children }) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(readInitialSidebarState);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        String(isSidebarCollapsed)
      );
    } catch (error) {
      // localStorage может быть недоступен
    }
  }, [isSidebarCollapsed]);

  return (
    <div
      className={`app-shell ${
        isSidebarCollapsed ? "app-shell--sidebar-collapsed" : ""
      }`}
    >
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggle={() => setIsSidebarCollapsed((current) => !current)}
      />

      <main className="app-main">{children}</main>
    </div>
  );
}