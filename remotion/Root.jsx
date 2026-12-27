import React from 'react';
import { Composition } from 'remotion';
import { ShortsVideo } from './ShortsVideo';

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="ShortsVideo"
        component={ShortsVideo}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          title: 'Lumio 2D Studio',
          theme: 'obsidian',
          scenes: [
            {
              heading: 'Welcome to Lumio 2D Studio',
              caption: 'Self-hosted 9:16 2D animation running on ARM64.',
              mood: 'energetic',
              accentIcon: 'bolt',
              durationInFrames: 150,
            },
          ],
          audioUrl: null,
        }}
        calculateMetadata={({ props }) => {
          const totalFrames = (props.scenes || []).reduce(
            (sum, s) => sum + Math.max(60, Number(s.durationInFrames) || 120),
            0
          );
          return {
            durationInFrames: Math.max(90, totalFrames),
            fps: 30,
            width: 1080,
            height: 1920,
          };
        }}
      />
    </>
  );
};
