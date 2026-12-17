import React, { useEffect, useMemo, useState } from 'react';
import { Box, TablePagination } from '@mui/material';

/**
 * Reusable client-side pagination hook that slices arrays safely
 * and resets the page index if the filtered item count shrinks.
 */
export function usePagination(items = [], defaultRowsPerPage = 10) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(defaultRowsPerPage);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil((items?.length || 0) / rowsPerPage) - 1);
    if (page > maxPage) {
      setPage(0);
    }
  }, [items?.length, rowsPerPage, page]);

  const pagedItems = useMemo(() => {
    if (!Array.isArray(items)) return [];
    const start = page * rowsPerPage;
    return items.slice(start, start + rowsPerPage);
  }, [items, page, rowsPerPage]);

  return {
    page,
    rowsPerPage,
    setPage,
    setRowsPerPage,
    pagedItems,
    totalCount: items?.length || 0,
  };
}

/**
 * Clean, responsive pagination bar built on MUI TablePagination.
 */
export function DataPagination({
  count,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  rowsPerPageOptions = [10, 25, 50],
  labelRowsPerPage = 'Rows:',
}) {
  if (!count || count <= 0) return null;

  return (
    <Box sx={{ borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
      <TablePagination
        component="div"
        count={count}
        page={page}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={rowsPerPageOptions}
        labelRowsPerPage={labelRowsPerPage}
        onPageChange={(_, newPage) => onPageChange(newPage)}
        onRowsPerPageChange={(e) => {
          onRowsPerPageChange(parseInt(e.target.value, 10));
          onPageChange(0);
        }}
        sx={{
          '.MuiTablePagination-toolbar': {
            flexWrap: 'wrap',
            justifyContent: { xs: 'center', sm: 'flex-end' },
            px: { xs: 1, sm: 2 },
            minHeight: 48,
          },
          '.MuiTablePagination-spacer': {
            display: { xs: 'none', sm: 'block' },
          },
        }}
      />
    </Box>
  );
}

export default DataPagination;
