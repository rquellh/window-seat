/** Nothing but cloud and sky. */
export const DISTANT = /* glsl */ `
float distant(vec3 eye, vec3 ray, out vec3 color, out float away) {
  color = vec3(0.0);
  away = 60000.0;
  return 0.0;
}

vec3 lightCloud(vec3 color, vec3 p, vec3 ray) {
  return color;
}
`;
