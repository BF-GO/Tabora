import { t } from "../../lib/i18n/index.ts";
import { useEffect, useState, type ReactNode } from "react";
import { browser } from "wxt/browser";

type Permission = "history" | "tabs";
export type Permissions = Record<Permission, boolean>;

function usePermission(permission: Permission) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      const allowed = await browser.permissions
        .contains({ permissions: [permission] })
        .catch(() => false);
      if (active) setEnabled(allowed);
    }
    void refresh();
    browser.permissions.onAdded.addListener(refresh);
    browser.permissions.onRemoved.addListener(refresh);
    return () => {
      active = false;
      browser.permissions.onAdded.removeListener(refresh);
      browser.permissions.onRemoved.removeListener(refresh);
    };
  }, [permission]);
  return enabled;
}

export function usePermissions(): Permissions {
  const tabs = usePermission("tabs");
  const history = usePermission("history");
  return { tabs, history };
}

type SettingProps = {
  permission: Permission;
  enabled: boolean;
  title: string;
  children: ReactNode;
};

function PermissionSetting({
  permission,
  enabled,
  title,
  children,
}: SettingProps) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function toggle() {
    setPending(true);
    setMessage("");
    const access = { permissions: [permission] };
    try {
      const changed = enabled
        ? await browser.permissions.remove(access)
        : await browser.permissions.request(access);
      if (!changed) {
        if (permission === "tabs") setMessage(t.unchanged);
        else setMessage(enabled ? t.revokeFailed : t.datesHidden);
      }
    } catch {
      setMessage(permission === "history" ? t.historyDenied : t.tabsDenied);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="visit-setting">
      <div className="row">
        <strong>{title}</strong>
        <button
          type="button"
          className="normal"
          disabled={pending}
          onClick={toggle}
        >
          {enabled ? t.disable : t.enable}
        </button>
      </div>
      <p>{children}</p>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export function PermissionSettings({
  permissions,
}: {
  permissions: Permissions;
}) {
  return (
    <>
      <PermissionSetting
        permission="tabs"
        enabled={permissions.tabs}
        title={t.reuseTabs}
      >
        {t.tabsHint}
      </PermissionSetting>
      <PermissionSetting
        permission="history"
        enabled={permissions.history}
        title={t.lastVisit}
      >
        {t.historyHint}
      </PermissionSetting>
    </>
  );
}
