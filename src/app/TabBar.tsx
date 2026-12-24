// The phone's tab bar: Ionic's own tab bar parts, used directly because the app keeps its own addresses (React Router).
import { createElement } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { defineCustomElement as defineBar } from '@ionic/core/components/ion-tab-bar.js';
import { defineCustomElement as defineButton } from '@ionic/core/components/ion-tab-button.js';
import { IonLabel } from '@ionic/react';
import { TABS, activeTab } from './nav';

defineBar(); defineButton();

export function TabBar() {
  const { pathname } = useLocation(), nav = useNavigate(), active = activeTab(pathname);
  return createElement('ion-tab-bar', { slot: 'bottom', translucent: true, selectedTab: active, 'aria-label': 'Main' }, TABS.map(t => createElement('ion-tab-button', {
    key: t.to, tab: t.to, href: '#' + t.to, selected: active === t.to, onClick: (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); nav(t.to); },
  }, <t.icon />, <IonLabel>{t.label}</IonLabel>)));
}
