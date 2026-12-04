import { APP_TODAY } from './config.js';

function serverToday() {
  if (APP_TODAY) return APP_TODAY;
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isAcceptingApplications(campaign) {
  if (campaign.status !== 'published' || typeof campaign.opensAt !== 'string' || typeof campaign.closesAt !== 'string') {
    return false;
  }

  const today = serverToday();
  return today >= campaign.opensAt.slice(0, 10) && today <= campaign.closesAt.slice(0, 10);
}
