import React, { useEffect, useState } from 'react';
import { useVocabulary } from '../services/vocabulary';
import { can, getSessionUser } from '../services/session';
import { LayoutDashboard, Calendar, PhoneCall, LogOut, CalendarCheck, BarChart3, Settings, ChevronDown, ChevronRight, Menu, X, Sun, Moon } from 'lucide-react';
import { SETUP_SECTIONS, isSetupTab } from '../pages/setup/sections';
import { applyTheme, getSavedTheme } from '../services/theme';
import type { ThemeMode } from '../services/theme';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  activeTab,
  setActiveTab,
  onLogout,
}) => {
  const { tenantName, industry, error: businessError } = useVocabulary();
  const user = getSessionUser();

  // Each screen is shown only if the role allows it (the server checks again on every request).
  const menuItems = [
    { id: 'dashboard', name: industry === 'HEALTHCARE' ? 'Clinic workspace' : 'Overview', icon: LayoutDashboard, allowed: can('dashboard.view') },
    { id: 'booking-overview', name: 'Booking overview', icon: CalendarCheck, allowed: industry === 'HEALTHCARE' && can('appointments.view') },
    { id: 'calendar', name: 'Calendar View', icon: Calendar, allowed: can('appointments.view') },
    { id: 'logs', name: 'Call Transcripts', icon: PhoneCall, allowed: can('calls.view') },
    { id: 'book-online', name: 'New Booking', icon: CalendarCheck, allowed: can('appointments.create') },
    { id: 'analytics', name: 'Analytics', icon: BarChart3, allowed: can('appointments.view') && can('calls.view') },
  ].filter((item) => item.allowed);

  // Setup is a group in the sidebar. A user sees only the sections their role allows (none = no Setup item).
  const setupItems = SETUP_SECTIONS.filter((section) => section.permissions.some((permission) => can(permission)));
  const setupActive = isSetupTab(activeTab);
  const [setupOpen, setSetupOpen] = useState(setupActive);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => getSavedTheme());
  const toggleSetup = () => {
    if (!setupOpen && !setupActive && setupItems[0]) setActiveTab(setupItems[0].tab);
    setSetupOpen(!setupOpen);
  };
  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  const navigate = (tab: string) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Mobile backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-slate-900 border-r border-slate-800 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Logo Brand */}
          <div className="p-6 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-sky-500/10 p-2 rounded-lg text-sky-400">
                <CalendarCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <p className="font-bold text-base leading-none tracking-tight text-slate-100">
                  VoiceAgent
                </p>
                <span className="text-xs text-slate-400 font-medium">
                  Booking Desk
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-sky-500/12 text-sky-300 border-l-2 border-sky-400'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span>{item.name}</span>
                </button>
              );
            })}

            {setupItems.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={toggleSetup}
                  aria-expanded={setupOpen}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    setupActive ? 'text-sky-400' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center space-x-3">
                    <Settings className="w-5 h-5" aria-hidden="true" />
                    <span>Setup</span>
                  </span>
                  {setupOpen ? <ChevronDown className="w-4 h-4" aria-hidden="true" /> : <ChevronRight className="w-4 h-4" aria-hidden="true" />}
                </button>
                {setupOpen && (
                  <ul className="mt-1 ml-5 pl-3 border-l border-slate-800 space-y-1">
                    {setupItems.map((section) => {
                      const SectionIcon = section.icon;
                      const active = activeTab === section.tab;
                      return (
                        <li key={section.id}>
                          <button
                            type="button"
                            onClick={() => navigate(section.tab)}
                            aria-current={active ? 'page' : undefined}
                            className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                              active ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                            }`}
                          >
                            <SectionIcon className="w-4 h-4" aria-hidden="true" />
                            <span>{section.name}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </nav>
        </div>

        {/* Footer Tenant context, Theme toggle & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="px-3.5 py-2.5 bg-slate-950 rounded-xl border border-slate-800">
            <p className="text-xs text-slate-400 font-semibold tracking-wider uppercase">Business</p>
            <p className="text-sm font-medium text-slate-100 truncate mt-0.5">
              {tenantName ?? (businessError ? 'Could not load' : 'Loading…')}
            </p>
            {user && (
              <p className="text-xs text-slate-400 truncate mt-0.5" title={user.email}>
                {user.name || user.email} · {user.roleName.toLowerCase()}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center space-x-3 px-3.5 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800/70 hover:text-slate-100 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-sky-400" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center space-x-3 px-3.5 py-2 rounded-lg text-sm font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main View Container */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Header */}
        <header className="h-14 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 flex items-center gap-3 px-4 sm:px-6 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-slate-100 hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="text-base font-semibold tracking-tight text-slate-100 truncate">
            {setupActive ? `Setup: ${SETUP_SECTIONS.find((section) => section.tab === activeTab)?.name ?? ''}` : menuItems.find((item) => item.id === activeTab)?.name || 'Dashboard'}
          </h1>
          {/* No "agent active" light: the app has no real way to know that, so it shows nothing. */}
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
};
