'use client';

import { useMemo } from 'react';
import { useDocsSearch } from 'fumadocs-core/search/client';
import { staticClient } from 'fumadocs-core/search/client/orama-static';
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from 'fumadocs-ui/components/dialog/search';
import { manualFirst } from '@/lib/manual-first';

/** The search of Fumadocs, with its results put in order by `manualFirst`. The index is a file that the browser loads when somebody opens the search. */
export default function Search({ api, ...props }: SharedProps & { api?: string }) {
  const client = useMemo(() => {
    const index = staticClient({ from: api });
    return { deps: [api], search: async (query: string) => manualFirst(await index.search(query), query) };
  }, [api]);
  return (
    <SearchDialog {...useDocsSearch({ client })} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}
