import { Redirect } from 'expo-router';

/** An address this app does not have (e.g. an old admin link or bookmark) opens Home instead of an error page. */
export default function NotFound() {
  return <Redirect href="/" />;
}
