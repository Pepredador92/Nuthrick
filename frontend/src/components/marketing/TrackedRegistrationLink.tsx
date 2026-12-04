"use client";

import type { ComponentPropsWithoutRef } from 'react';
import { trackRegistration } from '@/src/services/siteAnalytics';

type LinkEvent = Parameters<typeof trackRegistration>[0];

export function TrackedRegistrationLink({ event, onClick, ...props }: ComponentPropsWithoutRef<'a'> & { event: LinkEvent }) {
  return <a {...props} onClick={click => { onClick?.(click); trackRegistration(event); }} onAuxClick={click => {
    if (click.button === 1) trackRegistration(event);
  }} />;
}
