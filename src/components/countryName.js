// Nom d'un pays dans la langue affichée, à partir de son code (ex. « TG » -> « Togo »)
export const countryName = (code, lang = 'fr') => {
  if (!code) return '';
  try { return new Intl.DisplayNames([lang], { type: 'region' }).of(code); } catch { return code; }
};
