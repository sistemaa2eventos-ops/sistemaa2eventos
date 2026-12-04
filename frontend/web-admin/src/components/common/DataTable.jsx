import React from 'react';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';

// Ícone do estado vazio: 40px, neutro (cor só do texto, sem estado)
const EstadoVazioIcone = () => <InboxOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary', opacity: 0.5 }} />;
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  CircularProgress,
  Box,
  useMediaQuery,
  useTheme,
  Card,
  CardContent,
  Stack,
  Checkbox,
  Typography
} from '@mui/material';
import { cores, direcao, tom } from '../../styles/tokens';

// Visual NZT (guia): cabeçalho e linhas nas cores do tema (claro ou escuro). No visual atual, os valores de sempre.
const NZT = direcao.nzt;
const FUNDO_CABECALHO = NZT ? cores.afundado : '#0A1628';
const TEXTO_CABECALHO = NZT ? cores.textoSecundario : '#94A3B8';
const LINHA = NZT ? cores.divisoria : 'rgba(255, 255, 255, 0.05)';
const CAIXA = NZT ? cores.bordaCampo : 'rgba(255,255,255,0.3)';
const FUNDO_ACOES = NZT ? cores.superficie : '#0A1628';
const SOMBRA_ACOES = NZT ? `-1px 0 0 ${cores.divisoria}` : '-4px 0 8px rgba(0,0,0,0.3)';

const DataTable = ({
  columns,
  data = [],
  loading = false,
  page = 0,
  rowsPerPage = 10,
  totalCount = 0,
  onPageChange = () => { },
  onRowsPerPageChange = () => { },
  checkboxSelection = false,
  selected = [],
  onSelectionChange = () => { },
  onRowDoubleClick = undefined,
  maxHeight = 540,
  sx = {}
}) => {
  const theme = useTheme();
  // No celular e no tablet (< 900px) usa os cards empilhados para toque confortável; acima disso usa a tabela
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  // Paginação inteligente: se totalCount for informado, usa servidor; caso contrário, pagina no cliente
  const isServerPagination = totalCount > 0;
  const effectiveTotalCount = isServerPagination ? totalCount : data.length;

  const [internalPage, setInternalPage] = React.useState(0);
  const [internalRowsPerPage, setInternalRowsPerPage] = React.useState(rowsPerPage);

  const activeRowsPerPage = isServerPagination ? rowsPerPage : internalRowsPerPage;
  const maxPage = effectiveTotalCount > 0 ? Math.ceil(effectiveTotalCount / activeRowsPerPage) - 1 : 0;
  const safePage = effectiveTotalCount === 0 ? 0 : Math.max(0, Math.min(page, maxPage));
  const activePage = isServerPagination ? safePage : Math.min(internalPage, maxPage);

  const handlePageChange = (event, newPage) => {
    if (isServerPagination) {
      onPageChange(event, newPage);
    } else {
      setInternalPage(newPage);
    }
  };

  const handleRowsPerPageChange = (event) => {
    const newRows = parseInt(event.target.value, 10);
    if (isServerPagination) {
      onRowsPerPageChange(event);
    } else {
      setInternalRowsPerPage(newRows);
      setInternalPage(0);
    }
  };

  const paginatedData = isServerPagination
    ? data
    : data.slice(activePage * activeRowsPerPage, activePage * activeRowsPerPage + activeRowsPerPage);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress sx={{ color: cores.primaria }} />
      </Box>
    );
  }

  const handleSelectAll = (event) => {
    if (event.target.checked) {
      onSelectionChange(paginatedData.map((r) => r.id));
    } else {
      onSelectionChange([]);
    }
  };

  const handleSelectOne = (event, id) => {
    const selectedIndex = selected.indexOf(id);
    let newSelected = [];

    if (selectedIndex === -1) {
      newSelected = newSelected.concat(selected, id);
    } else if (selectedIndex === 0) {
      newSelected = newSelected.concat(selected.slice(1));
    } else if (selectedIndex === selected.length - 1) {
      newSelected = newSelected.concat(selected.slice(0, -1));
    } else if (selectedIndex > 0) {
      newSelected = newSelected.concat(
        selected.slice(0, selectedIndex),
        selected.slice(selectedIndex + 1)
      );
    }
    onSelectionChange(newSelected);
  };

  const isSelected = (id) => selected.indexOf(id) !== -1;

  // Mobile Render (Stacked Cards organizados com cabeçalho e barra de ações)
  if (isMobile) {
    const photoCol = columns.find((c) => c.id === 'foto_url' || c.id === 'avatar');
    const actionCol = columns.find((c) => c.id === 'acoes' || c.id === 'actions');
    const dataCols = columns.filter((c) => c !== photoCol && c !== actionCol);
    const titleCol = dataCols[0];
    const bodyCols = dataCols.slice(1);

    return (
      <Box sx={{ width: '100%', ...sx }}>
        <Stack spacing={1.5} sx={{ mb: 1.5 }}>
          {paginatedData.length === 0 ? (
            <Paper sx={{ p: 3, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
              <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1 }}>
                <EstadoVazioIcone />
                <Typography variant="body1" sx={{ fontWeight: 600 }}>Nenhum registro encontrado</Typography>
                <Typography variant="body2" color="text.secondary">Ajuste a busca ou os filtros para ver outros resultados.</Typography>
              </Box>
            </Paper>
          ) : (
            paginatedData.map((row, index) => (
              <Card
                key={row.id || index}
                variant="outlined"
                sx={{
                  bgcolor: isSelected(row.id) ? tom(cores.primaria, 0.05) : 'rgba(255,255,255,0.02)',
                  borderColor: isSelected(row.id) ? cores.primaria : 'rgba(255,255,255,0.1)',
                  borderRadius: 1.5
                }}
                onDoubleClick={onRowDoubleClick ? () => onRowDoubleClick(row) : undefined}
              >
                <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
                  {/* Cabeçalho do Card (Checkbox + Foto + Coluna Principal) */}
                  {(checkboxSelection || photoCol || titleCol) && (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.25,
                        pb: bodyCols.length > 0 ? 1.25 : 0,
                        mb: bodyCols.length > 0 ? 1.25 : 0,
                        borderBottom: bodyCols.length > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none'
                      }}
                    >
                      {checkboxSelection && (
                        <Checkbox
                          size="small"
                          checked={isSelected(row.id)}
                          onChange={(event) => handleSelectOne(event, row.id)}
                          sx={{ p: 0.5, color: 'rgba(255,255,255,0.3)', '&.Mui-checked': { color: cores.primaria } }}
                        />
                      )}
                      {photoCol && (
                        <Box sx={{ flexShrink: 0 }}>
                          {typeof photoCol.format === 'function' ? photoCol.format(row[photoCol.id], row) : null}
                        </Box>
                      )}
                      {titleCol && (
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          {typeof titleCol.format === 'function' ? (
                            titleCol.format(row[titleCol.id], row)
                          ) : (
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: cores.textoForte }} noWrap>
                              {row[titleCol.id]}
                            </Typography>
                          )}
                        </Box>
                      )}
                    </Box>
                  )}

                  {/* Corpo do Card (Demais Colunas) */}
                  {bodyCols.length > 0 && (
                    <Stack spacing={0.85}>
                      {bodyCols.map((column, colIndex) => (
                        <Box
                          key={column.id}
                          sx={{
                            display: 'flex',
                            // Valor largo (foto + nome, várias etiquetas) desce para a linha de baixo
                            // em vez de transbordar por cima do rótulo
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            columnGap: 1.5,
                            rowGap: 0.5,
                            borderBottom: colIndex !== bodyCols.length - 1 ? '1px dashed rgba(255,255,255,0.05)' : 'none',
                            pb: colIndex !== bodyCols.length - 1 ? 0.85 : 0
                          }}
                        >
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, flexShrink: 0 }}>
                            {column.label}
                          </Typography>
                          <Box sx={{ flex: '1 1 auto', maxWidth: '100%', display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 0.5, textAlign: 'right', '& > *': { maxWidth: '100%', minWidth: 0 } }}>
                            {typeof column.format === 'function' ? column.format(row[column.id], row) : (
                              <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>{row[column.id]}</Typography>
                            )}
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  )}

                  {/* Rodapé de Ações */}
                  {actionCol && (
                    <Box
                      sx={{
                        mt: 1.25,
                        pt: 1,
                        borderTop: '1px solid rgba(255,255,255,0.08)',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        '& .MuiStack-root': {
                          width: '100%',
                          justifyContent: 'center',
                          flexWrap: 'wrap',
                          gap: 0.75
                        }
                      }}
                    >
                      {typeof actionCol.format === 'function' ? actionCol.format(row[actionCol.id], row) : row[actionCol.id]}
                    </Box>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </Stack>
        <TablePagination
          rowsPerPageOptions={[10, 25, 50, 100]}
          component="div"
          count={effectiveTotalCount}
          rowsPerPage={activeRowsPerPage}
          page={activePage}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          labelRowsPerPage="Itens"
          sx={{
            borderTop: 'none',
            '.MuiToolbar-root': { pl: 0, pr: 0, minHeight: 44, justifyContent: 'center' },
            '.MuiTablePagination-spacer': { display: 'none' },
            '.MuiTablePagination-selectLabel, .MuiTablePagination-select, .MuiTablePagination-selectIcon': { display: 'none' }
          }}
        />
      </Box>
    );
  }

  // Desktop Render (Standard Table)
  return (
    <Paper sx={{ width: '100%', overflow: 'hidden', bgcolor: 'transparent', boxShadow: 'none', ...sx }}>
      <TableContainer 
        sx={{ 
          maxHeight: maxHeight || 540, 
          overflowX: 'auto',
          borderRadius: 1.5,
          '&::-webkit-scrollbar': { height: 8, width: 8 },
          '&::-webkit-scrollbar-thumb': { bgcolor: tom(cores.primaria, 0.25), borderRadius: 1.5 },
          '&::-webkit-scrollbar-track': { bgcolor: 'rgba(0, 0, 0, 0.2)' }
        }} 
        component="div" 
        role="table" 
        aria-label="Tabela de dados"
      >
        <Table stickyHeader component="table" sx={{ minWidth: 'max-content' }}>
          <TableHead>
            <TableRow sx={{ bgcolor: `${FUNDO_CABECALHO} !important` }}>
              {checkboxSelection && (
                <TableCell 
                  padding="checkbox"
                  sx={{ 
                    bgcolor: `${FUNDO_CABECALHO} !important`, 
                    zIndex: 11,
                    borderBottom: '2px solid rgba(0, 212, 255, 0.25)' 
                  }}
                >
                  <Checkbox
                    indeterminate={selected.length > 0 && selected.length < paginatedData.length}
                    checked={paginatedData.length > 0 && selected.length === paginatedData.length}
                    onChange={handleSelectAll}
                    sx={{ color: CAIXA, '&.Mui-checked': { color: cores.primaria }, '&.MuiCheckbox-indeterminate': { color: cores.primaria } }}
                  />
                </TableCell>
              )}
              {columns.map((column) => {
                const ehAcoes = column.id === 'acoes' || column.id === 'actions';
                return (
                  <TableCell
                    key={column.id}
                    align={column.align || 'left'}
                    sx={{
                      bgcolor: `${FUNDO_CABECALHO} !important`,
                      color: `${TEXTO_CABECALHO} !important`,
                      fontWeight: 600,
                      fontSize: '0.75rem',
                      letterSpacing: '0.06em',
                      whiteSpace: 'nowrap',
                      zIndex: ehAcoes ? 12 : 10,
                      position: ehAcoes ? 'sticky' : 'static',
                      right: ehAcoes ? 0 : 'auto',
                      boxShadow: ehAcoes ? SOMBRA_ACOES : 'none',
                      borderBottom: NZT ? `1px solid ${cores.borda}` : '1px solid rgba(148, 163, 184, 0.16)',
                      minWidth: column.width || column.minWidth || 130,
                      width: column.width,
                      py: 1.5,
                      px: 2
                    }}
                  >
                    {column.label}
                  </TableCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + (checkboxSelection ? 1 : 0)} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                  <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1 }}>
                    <EstadoVazioIcone />
                    <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>Nenhum registro encontrado</Typography>
                    <Typography variant="body2" color="text.secondary">Ajuste a busca ou os filtros para ver outros resultados.</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              paginatedData.map((row, index) => {
                const isItemSelected = isSelected(row.id);
                return (
                  <TableRow
                    hover
                    role="row"
                    key={row.id || index}
                    aria-selected={isItemSelected}
                    selected={isItemSelected}
                    sx={{ 
                        '&.Mui-selected, &.Mui-selected:hover': { bgcolor: tom(cores.primaria, 0.05) },
                        '&:hover': { bgcolor: 'rgba(0, 212, 255, 0.02) !important' },
                        cursor: onRowDoubleClick ? 'pointer' : 'default',
                        transition: 'background-color 0.15s ease',
                    }}
                    onDoubleClick={onRowDoubleClick ? () => onRowDoubleClick(row) : undefined}
                  >
                    {checkboxSelection && (
                      <TableCell padding="checkbox" role="cell" sx={{ py: 1.2, px: 2, borderBottom: `1px solid ${LINHA}` }}>
                        <Checkbox
                          checked={isItemSelected}
                          onChange={(event) => handleSelectOne(event, row.id)}
                          inputProps={{ 'aria-label': `Selecionar linha ${index + 1}` }}
                          sx={{ color: CAIXA, '&.Mui-checked': { color: cores.primaria }, '&:focus-visible': { outline: '2px solid #00D4FF', outlineOffset: 2 } }}
                        />
                      </TableCell>
                    )}
                    {columns.map((column) => {
                      const ehAcoes = column.id === 'acoes' || column.id === 'actions';
                      return (
                        <TableCell 
                          key={column.id} 
                          align={column.align || 'left'}
                          sx={{
                            minWidth: column.width || column.minWidth || 130,
                            width: column.width,
                            whiteSpace: column.noWrap !== false ? 'nowrap' : 'normal',
                            py: 1.4,
                            px: 2,
                            position: ehAcoes ? 'sticky' : 'static',
                            right: ehAcoes ? 0 : 'auto',
                            bgcolor: ehAcoes ? FUNDO_ACOES : 'inherit',
                            zIndex: ehAcoes ? 2 : 1,
                            boxShadow: ehAcoes ? SOMBRA_ACOES : 'none',
                            borderBottom: `1px solid ${LINHA}`,
                            color: cores.textoSuave,
                            fontSize: '0.8125rem'
                          }}
                        >
                          {column.format ? column.format(row[column.id], row) : row[column.id]}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        rowsPerPageOptions={[10, 25, 50, 100]}
        component="div"
        count={effectiveTotalCount}
        rowsPerPage={activeRowsPerPage}
        page={activePage}
        onPageChange={handlePageChange}
        onRowsPerPageChange={handleRowsPerPageChange}
        labelRowsPerPage="Linhas por página"
        sx={{
          borderTop: `1px solid ${LINHA}`,
          color: cores.textoSecundario,
          '.MuiTablePagination-select': { color: cores.primaria, fontWeight: 700 },
          '.MuiTablePagination-displayedRows': { color: cores.textoSuave, fontSize: '0.8125rem' }
        }}
      />
    </Paper>
  );
};

export default DataTable;
