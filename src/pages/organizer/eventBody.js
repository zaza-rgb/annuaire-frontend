// src/pages/organizer/eventBody.js
// Sans photo : le corps reste un objet JSON. Avec photo : un FormData (multipart).
export function toRequestBody(payload, photo) {
  if (!photo) return payload;

  // FormData ne transporte que du texte :
  // - Laravel refuse "true" / "false" pour un booléen, il faut "1" / "0" ;
  // - null devient "" (que Laravel reconvertit en null), pour pouvoir vider un champ.
  const toText = (value) => {
    if (typeof value === 'boolean') return value ? '1' : '0';
    return value === null ? '' : value;
  };

  const fd = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) return;
    if (Array.isArray(value)) value.forEach((v) => fd.append(`${key}[]`, toText(v)));
    else fd.append(key, toText(value));
  });
  fd.append('photo', photo);
  return fd;
}
