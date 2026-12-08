import {fireEvent, render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {KeywordSearch} from '../../client/components/KeywordSearch';

it('submits the entered keyword', () => {
  const onSearch = vi.fn();
  render(<KeywordSearch busy={false} onSearch={onSearch} />);
  expect(screen.getByRole('button', {name: 'Search'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Search by title or author'), {target: {value: 'database'}});
  fireEvent.click(screen.getByRole('button', {name: 'Search'}));
  expect(onSearch).toHaveBeenCalledWith('database');
});

it('is locked while a request is pending', () => {
  render(<KeywordSearch busy={true} onSearch={vi.fn()} />);
  expect(screen.getByLabelText('Search by title or author')).toBeDisabled();
  expect(screen.getByRole('button', {name: 'Please wait...'})).toBeDisabled();
});
