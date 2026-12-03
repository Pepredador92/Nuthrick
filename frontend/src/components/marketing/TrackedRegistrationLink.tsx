"use client";

import type { ComponentPropsWithoutRef } from 'react';
import { trackRegistration } from '@/src/services/siteAnalytics';

type LinkEvent = Parameters<typeof trackRegistration>[0];

export function TrackedRegistrationLink({ event, ...props }: ComponentPropsWithoutRef<'a'> & { event: LinkEvent }) {
  return <a {...props} onClick={() => trackRegistration(event)} onAuxClick={click => {
    if (click.button === 1) trackRegistration(event);
  }} />;
}
