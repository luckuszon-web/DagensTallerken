// Samme regel ved bygning og i browseren: én ret pr. dato i Danmark.
export const dagensNummer = (antal, nu = new Date()) => {
  const dag = Math.floor(Date.parse(nu.toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" })) / 864e5);
  return (dag * 7919) % antal;
};
