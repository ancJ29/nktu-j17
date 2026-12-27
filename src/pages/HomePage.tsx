import { lazy } from 'react';
import { resolveClientCode } from '@/config/client-code';

const clientCode = resolveClientCode();

const HomePageNKTU = lazy(() => import('./by-clients/nktu/HomePage'));
const HomePageDungUy = lazy(() => import('./by-clients/dung-uy/HomePage'));
const HomePageDefault = lazy(() => import('./by-clients/default/HomePage'));

export default function HomePage() {
  if (clientCode === 'nktu') {
    return <HomePageNKTU />;
  }
  if (clientCode === 'dung-uy') {
    return <HomePageDungUy />;
  }
  return <HomePageDefault />;
}
