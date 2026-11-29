// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockToggleLike = vi.fn(async () => ({ liked: true, likes: '121' }));
const mockToggleBookmark = vi.fn(async () => ({ bookmarked: true }));
const mockToggleFollow = vi.fn(async () => ({ following: true }));
const mockShowToast = vi.fn();

vi.mock('../src/context/AppStateContext', () => ({
  useAppState: () => ({
    isSignedIn: true,
    toggleLike: mockToggleLike,
    toggleBookmark: mockToggleBookmark,
    toggleFollow: mockToggleFollow,
    showToast: mockShowToast,
  }),
}));

const mockApiFetch = vi.fn();
vi.mock('../src/lib/api', () => ({
  apiFetch: (...args) => mockApiFetch(...args),
}));

import ExploreFeedCard from '../src/components/ExploreFeedCard';

describe('ExploreFeedCard', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const sampleJourney = {
    id: 'hidden-shikoku',
    tag: 'Slow travel',
    route: 'TAKAMATSU → IYA VALLEY → KOCHI',
    routeStart: 'Takamatsu',
    routeEnd: 'Kochi',
    title: 'The Hidden Roads of Shikoku',
    days: 8,
    stopsCount: 3,
    meta: '8 days · 3 stops',
    image: '/uploads/cover.jpg',
    author: {
      initials: 'MT',
      name: 'Mika Tanaka',
      handle: '@mika.moves',
      avatarUrl: '',
    },
    likes: '120',
    likesCount: 120,
    thoughts: 1,
    isLiked: false,
    isBookmarked: false,
    isFollowingAuthor: false,
    canEdit: false,
    createdLabel: '2d ago',
    summary: 'Eight unhurried days tracing single-carriage mountain rails.',
    storyContent: '## Full blog',
    previewComments: [
      {
        id: 'c1',
        author: 'Alex Rivera',
        handle: '@alex.roams',
        text: 'Unforgettable udon near the port!',
        time: '1d ago',
      },
    ],
    stops: [
      {
        name: 'Takamatsu',
        day: 'DAY 01',
        mode: 'ferry & rail',
        note: 'Early morning udon near the port.',
        photos: [{ url: '/uploads/stop1.jpg', caption: 'Port view' }],
      },
      {
        name: 'Iya Valley',
        day: 'DAY 03',
        mode: 'local train',
        note: 'Misty suspension bridges.',
        photos: [],
      },
    ],
  };

  it('renders mini stops timeline, stop note peek, carousel navigation, like, and inline comment posting', async () => {
    mockApiFetch.mockResolvedValueOnce({
      comment: {
        id: 'c2',
        author: 'Ren Nakamura',
        handle: '@renfinds',
        text: 'Adding this to my autumn list!',
        time: 'Just now',
      },
    });

    render(
      <MemoryRouter>
        <ExploreFeedCard journey={sampleJourney} />
      </MemoryRouter>
    );

    // Mini stops timeline visible
    const timeline = screen.getByTestId('feed-mini-timeline');
    expect(timeline).toHaveTextContent('Takamatsu');
    expect(timeline).toHaveTextContent('Iya Valley');

    // Click stop chip to peek stop note
    fireEvent.click(screen.getByText('Iya Valley').closest('button'));
    expect(screen.getByText('Misty suspension bridges.')).toBeInTheDocument();

    // Navigate carousel to stop photo
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Next slide'));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    // Like post
    fireEvent.click(screen.getByLabelText('Like journey'));
    await waitFor(() => {
      expect(mockToggleLike).toHaveBeenCalledWith('hidden-shikoku');
    });

    // Inline comment preview & post
    expect(screen.getByText('Unforgettable udon near the port!')).toBeInTheDocument();
    const input = screen.getByPlaceholderText('Add a thought…');
    fireEvent.change(input, { target: { value: 'Adding this to my autumn list!' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/api/journeys/hidden-shikoku/comments',
        {
          method: 'POST',
          body: { text: 'Adding this to my autumn list!' },
        }
      );
      expect(
        screen.getByText('Adding this to my autumn list!')
      ).toBeInTheDocument();
    });
  });
});
