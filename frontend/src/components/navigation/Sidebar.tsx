import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  FileText,
  Settings,
  LogOut,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

interface SidebarProps {
  portal?: "admin" | "candidate" | "reports";
}

export function Sidebar({ portal = "reports" }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const reportMenuItems = [
    {
      label: "Analytics",
      icon: BarChart3,
      href: "/reports/analytics",
    },
    {
      label: "Exports",
      icon: FileText,
      href: "/reports/export",
    },
    {
      label: "Settings",
      icon: Settings,
      href: "/settings",
    },
  ];

  const menuItems =
    portal === "reports"
      ? reportMenuItems
      : [
          {
            label: "Dashboard",
            icon: BarChart3,
            href: "/dashboard",
          },
          {
            label: "Tests",
            icon: FileText,
            href: "/tests",
          },
        ];

  return (
    <aside className="w-64 border-r bg-background">
      <div className="flex flex-col h-screen">
        {/* Logo */}
        <div className="p-6 border-b">
          <h2 className="text-lg font-bold">Talentshire</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {portal === "reports" ? "Reports" : "Admin"}
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.href;

            return (
              <Button
                key={item.href}
                variant={isActive ? "default" : "ghost"}
                className="w-full justify-start gap-2"
                onClick={() => navigate(item.href)}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-4 border-t">
          <Button
            variant="ghost"
            className="w-full justify-start gap-2 text-destructive hover:text-destructive"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </div>
    </aside>
  );
}
