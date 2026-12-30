const host =
  typeof window !== 'undefined' && window.location?.hostname
    ? window.location.hostname
    : 'localhost';

export const environment = {
  apiUrl: `http://${host}:3000/api`,
  wsUrl: `http://${host}:3000`,
};
