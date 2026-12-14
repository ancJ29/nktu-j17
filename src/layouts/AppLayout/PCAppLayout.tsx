import {
  appBrand,
  appConfig,
  featureFlags,
  forceRefreshConfig,
  navViewerRules,
  themeConfig,
} from '@/config';
import { ROUTES } from '@/constants/routes';
import { useCurrentEmployee, useLanguageSync, useNavbarSync } from '@/hooks';
import { isSignedIn, useAuthStore } from '@/stores/useAuthStore';
import {
  getDisplayIconWhenCollapsed,
  getHeaderVariant,
  getNavbarVariant,
  getNavbarWidth,
  hasAvatarForEmployees,
} from '@/utils/permission';
import { useMyEmployee } from '@/hooks/useMyEmployee';
import { sharedUserStorage, SharedStorageKey } from '@/utils/storage';
import { cacheFlush } from '@/utils/appCache';
import { EmployeeReadyGate } from './EmployeeReadyGate';
import { IconName, LoadingFallback, PCAppLayout as PCAppLayoutUI } from '@credo/base-ui/components';
import type { CredoNavigationItem } from '@credo/base-ui/types';
import type { NavigationItem } from '@/types';
import { stripNavItemsForViewer, stripRootOnlyNavItems } from '@/config/navigation';
import { Container, Indicator } from '@mantine/core';
import { Suspense, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import { reloadPage } from '@credo/base-ui/utils';
import { showRefreshConfig } from '@/config/menu-access';
import { useClearCacheConfirm } from '@/hooks/useClearCacheConfirm';
import { useChangeMyPassword } from '@/hooks/useChangeMyPassword';
import { useCanOpenDepartmentPermissions } from '@/hooks/useCanOpenDepartmentPermissions';
import { EmployeeAvatar } from '@/components/EmployeeAvatar';

const hasAvatar = hasAvatarForEmployees();

const headerVariant = getHeaderVariant();
const logoSrc =
  headerVariant === 'light'
    ? appConfig.app.logoUrl || '/logo.svg'
    : appConfig.app.logoDarkBgUrl || appConfig.app.logoUrl || '/logo-white.svg';

export function PCAppLayout() {
  const { t, i18n } = useTranslation();
  const { user, loadProfile, isProfileLoaded } = useAuthStore();

  const signedIn = isSignedIn();

  const employee = useMyEmployee();
  const name = employee?.name || user?.name || '';
  const profileImage = hasAvatar ? employee?.extra?.profileImage : undefined;

  useLanguageSync({ isProfileLoaded });
  const { isRoot } = useCurrentEmployee({ isProfileLoaded, email: user?.email });
  const { navbarOpened, toggleNavbar } = useNavbarSync({ isProfileLoaded });

  const pcNavigation = useMemo(
    () =>
      stripNavItemsForViewer(
        stripRootOnlyNavItems(appConfig.navigation.pc, isRoot),
        { department: employee?.department, employeeId: employee?.id },
        navViewerRules,
      ),
    [isRoot, employee?.department, employee?.id],
  );

  const avatarNode = useMemo(() => {
    const inner = <EmployeeAvatar name={name} imageUrl={profileImage} />;
    if (!isRoot) return inner;
    return (
      <Indicator label="Root" size={16} color="red" position="bottom-end" offset={2} withBorder>
        {inner}
      </Indicator>
    );
  }, [isRoot, name, profileImage]);

  const handleLanguageChange = useCallback(
    async (languageCode: string) => {
      sharedUserStorage.set(SharedStorageKey.LANGUAGE, languageCode);
      await i18n.changeLanguage(languageCode);
      cacheFlush();
      reloadPage('language change');
    },
    [i18n],
  );

  const getNavLabel = useCallback(
    (item: NavigationItem) => (item.labelKey ? t(item.labelKey, item.label) : item.label),
    [t],
  );

  const handleMount = useCallback(() => {
    if (signedIn && !isProfileLoaded) {
      loadProfile();
    }
  }, [signedIn, isProfileLoaded, loadProfile]);

  const handleRefresh = useCallback(() => {
    cacheFlush();
    reloadPage('manual refresh');
  }, []);

  const showInstallApp = useMemo(
    () => !window.matchMedia('(display-mode: standalone)').matches,
    [],
  );

  const handleInstallApp = useCallback(() => {
    window.dispatchEvent(new Event('toggle-pwa-guide'));
  }, []);

  const clearCache = useClearCacheConfirm();
  const changePassword = useChangeMyPassword();

  const canOpenDepartmentPermissions = useCanOpenDepartmentPermissions();
  const userMenuLinks = canOpenDepartmentPermissions
    ? [
        {
          to: ROUTES.EMPLOYEES.ORG_SETTINGS,
          label: t('employees.org.permissionOverlays'),
          icon: IconName.Shield,
        },
      ]
    : undefined;

  return (
    <PCAppLayoutUI
      navigation={pcNavigation as CredoNavigationItem[]}
      getNavLabel={getNavLabel}
      appName={appBrand.name}
      appNameHtml={appBrand.nameHtml}
      logoSrc={logoSrc}
      user={user ? { name: user.name } : undefined}
      mainColor={themeConfig.mainColor}
      languageSwitcher={{
        languages: appConfig.languages,
        currentLanguage: i18n.language,
        onLanguageChange: handleLanguageChange,
      }}
      showLanguageSwitcher={featureFlags.common.languageSwitcher}
      onRefresh={handleRefresh}
      showRefreshConfig={showRefreshConfig}
      onRefreshConfig={() => {
        forceRefreshConfig().catch(console.error);
      }}
      showInstallApp={showInstallApp}
      onInstallApp={handleInstallApp}
      onClearCache={clearCache.open}

      onChangePassword={isRoot ? changePassword.open : undefined}
      userMenuLinks={userMenuLinks}
      labels={{
        languageTooltip: t('common.labels.language'),
        menuProfile: t('menu.profile'),
        menuSettings: t('menu.settings'),
        menuLogout: t('menu.logout'),
        menuReloadPage: t('menu.reloadPage'),
        menuRefreshConfig: t('menu.refreshConfig'),
        menuInstallApp: t('menu.installApp'),
        menuClearCache: t('menu.clearCache'),
        menuChangePassword: t('menu.changePassword'),
      }}
      buildInfo={appConfig.build ?? { version: '0.0.0', buildHash: '0000', buildTimestamp: '0000' }}
      logoutPath={ROUTES.AUTH.LOGOUT}
      profilePath={ROUTES.PROFILE}
      avatar={avatarNode}
      isAuthenticated={signedIn}
      isProfileLoaded={isProfileLoaded}
      loginPath={ROUTES.AUTH.LOGIN}
      onMount={handleMount}
      navbarWidth={getNavbarWidth()}
      navbarVariant={getNavbarVariant()}
      headerVariant={headerVariant}
      displayIconWhenCollapsed={getDisplayIconWhenCollapsed()}
      navbarOpenedProp={navbarOpened}
      onNavbarToggle={toggleNavbar}
    >
      <Suspense fallback={<LoadingFallback fullScreen />}>
        <Container fluid p="sm">
          <EmployeeReadyGate>
            <Outlet />
          </EmployeeReadyGate>
        </Container>
      </Suspense>
      {clearCache.modal}
      {changePassword.modal}
    </PCAppLayoutUI>
  );
}
