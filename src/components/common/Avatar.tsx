import React from 'react';
import { getMonogram, hashIdToAvatarIndex } from '../../utils/appearance';

export interface AvatarProps {
  id: string;
  name: string;
  size?: 'sm' | 'default' | 'drawer';
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  id,
  name,
  size = 'default',
  className = '',
}) => {
  const slot = hashIdToAvatarIndex(id || name);
  const monogram = getMonogram(name);

  const sizeClass =
    size === 'drawer'
      ? 'pm-avatar pm-avatar--drawer'
      : size === 'sm'
      ? 'pm-avatar pm-avatar--sm'
      : 'pm-avatar';

  return (
    <span
      data-av={slot}
      aria-hidden="true"
      className={`${sizeClass} ${className}`.trim()}
    >
      {monogram}
    </span>
  );
};
