import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Project } from '@/types';
import { favoritesFirst, sortProjects } from './project-filters';

const project = (id: string, startDate: string, isFavorite?: boolean) => ({ id, startDate, isFavorite }) as Project;

test('favoritesFirst keeps the chosen order inside the two groups', () => {
  const projects = [
    project('a', '2020-01-01', true), project('b', '2024-01-01'), project('c', '2022-01-01', false), project('d', '2023-01-01', true),
  ];
  const ids = (list: Project[]) => list.map(({ id }) => id).join('');
  assert.equal(ids(favoritesFirst(sortProjects(projects, 'date-desc'))), 'dabc');
  assert.equal(ids(favoritesFirst(sortProjects(projects, 'date-asc'))), 'adcb');
  assert.equal(ids(projects), 'abcd');
});
