export const LOCAL_PORT = 54329;
export const LOCAL_DATABASE = "wheel_of_life";
export const DEMO_DATABASE = "wheel_of_life_demo";
const SERVER_PASSWORD = "solo-local";

export function localUrls(port: number) {
  return {
    adminUrl: `postgres://postgres:postgres@127.0.0.1:${port}/${LOCAL_DATABASE}`,
    serverUrl: `postgres://wol_server:${SERVER_PASSWORD}@127.0.0.1:${port}/${LOCAL_DATABASE}`,
  };
}
