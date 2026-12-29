// Alt er noindex, indtil siden bygges med LIVE=1. Så kan Google aldrig indeksere en prøveversion.
export default { preview: process.env.LIVE !== "1", year: new Date().getFullYear() };
