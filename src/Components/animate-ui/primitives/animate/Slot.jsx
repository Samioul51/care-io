'use client';
import * as React from 'react';
import { motion, isMotionComponent } from 'motion/react';
import { cn } from '@/lib/utils';

// motion.create() returns a new component type. Cache it per child type so the
// component identity stays stable across renders and is only created once.
const motionComponentCache = new Map();

function getMotionComponent(type) {
  if (!motionComponentCache.has(type)) {
    motionComponentCache.set(type, motion.create(type));
  }
  return motionComponentCache.get(type);
}

function mergeRefs(...refs) {
  return (node) => {
    refs.forEach((ref) => {
      if (!ref) return;
      if (typeof ref === 'function') {
        ref(node);
      } else {
        ref.current = node;
      }
    });
  };
}

function mergeProps(childProps, slotProps) {
  const merged = { ...childProps, ...slotProps };

  if (childProps.className || slotProps.className) {
    merged.className = cn(childProps.className, slotProps.className);
  }

  if (childProps.style || slotProps.style) {
    merged.style = {
      ...(childProps.style),
      ...(slotProps.style),
    };
  }

  return merged;
}

function Slot({ children, ref, ...props }) {
  if (!React.isValidElement(children)) {
    return null;
  }

  const childType = children.type;
  if (!childType) {
    return null;
  }

  const isAlreadyMotion =
    typeof childType === 'object' &&
    childType !== null &&
    isMotionComponent(childType);

  const Base = isAlreadyMotion ? childType : getMotionComponent(childType);
  if (!Base) {
    return null;
  }

  const { ref: childRef, ...childProps } = children.props;
  const mergedProps = mergeProps(childProps, props);

  return React.createElement(Base, {
    ...mergedProps,
    ref: mergeRefs(childRef, ref),
  });
}

export { Slot };
