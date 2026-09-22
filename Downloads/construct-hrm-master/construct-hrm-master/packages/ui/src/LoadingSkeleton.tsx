import React from 'react';

export interface LoadingSkeletonProps {
  type?: 'text' | 'card' | 'table' | 'avatar';
  count?: number;
  className?: string;
}

export function LoadingSkeleton({ type = 'text', count = 1, className = '' }: LoadingSkeletonProps) {
  const renderSkeleton = (index: number) => {
    switch (type) {
      case 'card':
        return (
          <div key={index} className={`bg-white p-4 rounded-lg shadow border border-gray-100 ${className}`}>
            <div className="animate-pulse flex space-x-4">
              <div className="rounded-full bg-gray-200 h-10 w-10"></div>
              <div className="flex-1 space-y-6 py-1">
                <div className="h-2 bg-gray-200 rounded"></div>
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="h-2 bg-gray-200 rounded col-span-2"></div>
                    <div className="h-2 bg-gray-200 rounded col-span-1"></div>
                  </div>
                  <div className="h-2 bg-gray-200 rounded"></div>
                </div>
              </div>
            </div>
          </div>
        );
      
      case 'table':
        return (
          <div key={index} className={`w-full ${className}`}>
            <div className="animate-pulse flex flex-col">
              <div className="h-10 bg-gray-200 rounded-t-md mb-2"></div>
              <div className="h-12 bg-gray-100 mb-1"></div>
              <div className="h-12 bg-gray-100 mb-1"></div>
              <div className="h-12 bg-gray-100 mb-1"></div>
              <div className="h-12 bg-gray-100 rounded-b-md"></div>
            </div>
          </div>
        );
      
      case 'avatar':
        return (
          <div key={index} className={`animate-pulse rounded-full bg-gray-200 h-12 w-12 ${className}`}></div>
        );
        
      case 'text':
      default:
        return (
          <div key={index} className={`animate-pulse ${className}`}>
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        );
    }
  };

  return (
    <>
      {Array.from({ length: count }).map((_, index) => renderSkeleton(index))}
    </>
  );
}
