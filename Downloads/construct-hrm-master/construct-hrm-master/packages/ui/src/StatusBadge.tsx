import React from 'react';
import { Badge } from './Badge';

export type StatusType = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'TERMINATED' | 'COMPLETED' | 'ON_HOLD' | 'PLANNING';

export interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const normalizedStatus = status.toUpperCase();
  
  let variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' = 'neutral';
  
  switch (normalizedStatus) {
    case 'ACTIVE':
    case 'APPROVED':
    case 'COMPLETED':
      variant = 'success';
      break;
    case 'PENDING':
    case 'ON_HOLD':
    case 'PLANNING':
      variant = 'warning';
      break;
    case 'REJECTED':
    case 'TERMINATED':
    case 'INACTIVE':
      variant = 'danger';
      break;
    default:
      variant = 'neutral';
  }

  // Format status text: replace underscores with spaces and capitalize words
  const label = normalizedStatus
    .split('_')
    .map(word => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}
