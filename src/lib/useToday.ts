import { useMemo } from 'react';
import { toYMD, type YMD } from './dates';
/** Today's local date as YYYY-MM-DD (stable for the lifetime of the page view). */
export function useToday(): YMD { return useMemo(() => toYMD(new Date()), []); }
