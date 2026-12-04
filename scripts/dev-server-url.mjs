/** Match the IPv4 listener selected by the repository's --host=0.0.0.0 command. */
export function electronDevServerUrl(value) {
  if (!value) throw new Error('Vite did not provide its development server URL');
  const url = new URL(value);
  if (url.hostname === 'localhost') url.hostname = '127.0.0.1';
  return url.href;
}
