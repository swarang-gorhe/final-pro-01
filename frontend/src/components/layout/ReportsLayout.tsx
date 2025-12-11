import { Outlet } from "react-router-dom";
import { NavigationBar } from "@/components/navigation/NavigationBar";
import { Sidebar } from "@/components/navigation/Sidebar";

/**
 * Reports & Analytics Portal Layout
 * Used for Portal 3: Reports & Analytics (Port 3001)
 */
export function ReportsLayout() {
  return (
    <div className="flex h-screen bg-background">
      <Sidebar portal="reports" />
      <div className="flex-1 flex flex-col">
        <NavigationBar portal="reports" />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
