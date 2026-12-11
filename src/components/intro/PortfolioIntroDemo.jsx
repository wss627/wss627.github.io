import React from 'react';
import PortfolioIntroOverlay from './PortfolioIntroOverlay';

export default function PortfolioIntroDemo({ homeHref = '/' }) {
  return <PortfolioIntroOverlay mode="demo" homeHref={homeHref} />;
}
