import { Redirect } from 'expo-router';

/**
 * App entry → household sandwich shell (All Today).
 * Person hubs and digests remain reachable from shell sections.
 */
export default function IndexRedirect() {
  return <Redirect href="/(household)/today" />;
}
