// The web calls `store.use()` straight inside components. The React Compiler (on in this app) only treats names like
// useSomething as hooks, so such a call ends up behind a condition and React stops with "Rendered fewer hooks than
// expected" on the next render. Wrapping each one in a named hook keeps it unconditional.
import { substituteStore, teamReviewStore } from '@/web/features/organization/data/manager-data';

export const useTeamReviews = () => teamReviewStore.use();
export const useSubstitutes = () => substituteStore.use();
