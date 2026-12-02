/** The web re-exports these from its login module; mobile checks permissions with `useAccess` (src/lib/access.js). */
export const usePermission = () => ({ can: () => true, loading: false });
export const Can = ({ children }) => children;
