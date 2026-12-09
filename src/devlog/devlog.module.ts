import { Module } from '@nitrostack/core';
import { DevlogTools } from './devlog.tools.js';

@Module({
  name: 'devlog',
  description: 'Turns GitHub commits into Dev.to posts',
  controllers: [DevlogTools]
})
export class DevlogModule {}