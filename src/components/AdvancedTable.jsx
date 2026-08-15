import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { ArrowUp, ArrowDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Filter, ArrowUpDown, GripVertical, Search, Pin, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { cn } from '../lib/utils';

const AdvancedTable = ({ columns: initialColumns, data, groupBy = null, pageSize: initialPageSize = 50, externalCurrentPage = null, onPageChange = null, className = "", maxHeight = 'calc(100vh - 280px)' }) => {
    // State
    const [sortConfig, setSortConfig] = useState(null); // { key, direction }
    const [filters, setFilters] = useState({}); // { key: [selectedValues] }
    const [likeFilters, setLikeFilters] = useState({}); // { key: 'substring' }
    const [likeFilterTypes, setLikeFilterTypes] = useState({}); // { key: 'contains' | 'startsWith' | 'endsWith' }
    const [filterOpen, setFilterOpen] = useState(null); // Key of column with open filter menu
    const [internalPage, setInternalPage] = useState(1);
    const [pageSize] = useState(initialPageSize);

    // --- Column Order & Resize State ---
    const [columnOrder, setColumnOrder] = useState(() => initialColumns.map((_, i) => i));
    const [columnWidths, setColumnWidths] = useState(() =>
        initialColumns.reduce((acc, col) => ({ ...acc, [col.key]: col.defaultWidth || 140 }), {})
    );
    const [frozenColumns, setFrozenColumns] = useState([]);

    // --- Column Search State ---
    const [columnSearchKeyword, setColumnSearchKeyword] = useState('');
    const [highlightedColumn, setHighlightedColumn] = useState(null);
    const [searchMatchIndex, setSearchMatchIndex] = useState(0);
    const scrollContainerRef = useRef(null);
    const thRefs = useRef({});

    // Sync columnOrder and columnWidths when initialColumns or data changes
    useEffect(() => {
        setColumnOrder(initialColumns.map((_, i) => i));
        
        const charWidth = 8; // Approximate px per character
        const paddingAndIcons = 90; // Padding + sort icon + filter icon
        
        const newWidths = initialColumns.reduce((acc, col) => {
            let maxLen = String(col.label || '').length;
            
            if (data && data.length > 0) {
                // Check sample size (first 100 rows) to avoid lag on huge datasets
                const sampleData = data.slice(0, 100);
                sampleData.forEach(row => {
                    const contentStr = typeof row[col.key] === 'object' && row[col.key] !== null 
                        ? JSON.stringify(row[col.key]) 
                        : String(row[col.key] || '');
                    if (contentStr.length > maxLen) {
                        maxLen = contentStr.length;
                    }
                });
            }
            
            // Limit width between 130px and 600px
            const calcWidth = Math.min(Math.max(maxLen * charWidth + paddingAndIcons, 130), 600);
            acc[col.key] = col.defaultWidth ? Math.max(col.defaultWidth, calcWidth) : calcWidth;
            return acc;
        }, {});
        
        setColumnWidths(newWidths);
    }, [initialColumns.length, initialColumns.map(c => c.key).join('|'), data]);

    // Drag-to-Reorder refs
    const dragSourceIndex = useRef(null);
    const [dragOverIndex, setDragOverIndex] = useState(null);

    // Drag-to-Resize refs
    const resizingKey = useRef(null);
    const resizeStartX = useRef(0);
    const resizeStartWidth = useRef(0);

    // Derive ordered columns — guard against stale indices
    const columns = useMemo(() => {
        let baseCols = initialColumns;
        if (columnOrder.length === initialColumns.length) {
            baseCols = columnOrder.map(i => initialColumns[i]).filter(Boolean);
        }
        
        const frozen = baseCols.filter(c => frozenColumns.includes(c.key));
        const unfrozen = baseCols.filter(c => !frozenColumns.includes(c.key));
        
        return [...frozen, ...unfrozen];
    }, [columnOrder, initialColumns, frozenColumns]);

    // Use external page if provided, otherwise use internal state
    const currentPage = externalCurrentPage !== null ? externalCurrentPage : internalPage;

    const handlePageChange = (newPage) => {
        if (onPageChange) {
            onPageChange(newPage);
        } else {
            setInternalPage(newPage);
        }
    };

    // =========================================================
    // Column Search Handler
    // =========================================================
    const executeColumnSearch = () => {
        if (!columnSearchKeyword) {
            setSearchMatchIndex(0);
            return;
        }
        const lower = columnSearchKeyword.toLowerCase();
        const foundCols = columns.filter(c => (c.label || c.key).toLowerCase().includes(lower));
        
        if (foundCols.length > 0) {
            const colToFocus = foundCols[searchMatchIndex % foundCols.length];
            setHighlightedColumn(colToFocus.key);
            
            const thEl = thRefs.current[colToFocus.key];
            if (thEl && scrollContainerRef.current) {
                const container = scrollContainerRef.current;
                const scrollLeft = thEl.offsetLeft - container.offsetWidth / 2 + thEl.offsetWidth / 2;
                container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
            }
            
            setSearchMatchIndex(prev => prev + 1);
            setTimeout(() => setHighlightedColumn(null), 3000);
        }
    };

    // =========================================================
    // Export Excel (.xlsx) Handler
    // =========================================================
    const handleExportExcel = () => {
        if (!processedData || processedData.length === 0) return;

        // Map data to match columns
        const exportData = processedData.map(row => {
            const rowData = {};
            columns.forEach(c => {
                let val = row[c.key];
                if (val === null || val === undefined) val = '';
                else if (typeof val === 'object') val = JSON.stringify(val);
                rowData[c.label || c.key] = val;
            });
            return rowData;
        });

        // Create a new workbook and worksheet
        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Report Data");

        // Generate Excel file and trigger download
        XLSX.writeFile(workbook, "export_data.xlsx");
    };

    // =========================================================
    // Column Drag-to-Reorder Handlers
    // =========================================================
    const handleDragStart = (e, visualIndex) => {
        dragSourceIndex.current = visualIndex;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(visualIndex));
        // Ghost image: use the th element
        e.currentTarget.style.opacity = '0.5';
    };

    const handleDragEnd = (e) => {
        e.currentTarget.style.opacity = '1';
        setDragOverIndex(null);
        dragSourceIndex.current = null;
    };

    const handleDragOver = (e, visualIndex) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragSourceIndex.current !== null && dragSourceIndex.current !== visualIndex) {
            setDragOverIndex(visualIndex);
        }
    };

    const handleDrop = (e, visualIndex) => {
        e.preventDefault();
        const from = dragSourceIndex.current;
        if (from === null || from === visualIndex) return;

        setColumnOrder(prev => {
            const next = [...prev];
            const [removed] = next.splice(from, 1);
            next.splice(visualIndex, 0, removed);
            return next;
        });
        setDragOverIndex(null);
        dragSourceIndex.current = null;
    };

    // =========================================================
    // Column Resize Handlers
    // =========================================================
    const handleResizeMouseDown = useCallback((e, colKey) => {
        e.preventDefault();
        e.stopPropagation();
        resizingKey.current = colKey;
        resizeStartX.current = e.clientX;
        resizeStartWidth.current = columnWidths[colKey] || 140;

        const onMouseMove = (ev) => {
            if (!resizingKey.current) return;
            const delta = ev.clientX - resizeStartX.current;
            const newWidth = Math.max(60, resizeStartWidth.current + delta);
            setColumnWidths(prev => ({ ...prev, [resizingKey.current]: newWidth }));
        };

        const onMouseUp = () => {
            resizingKey.current = null;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };

        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }, [columnWidths]);

    // --- Filter Logic ---

    // Get unique values for each column to build filter options
    const getUniqueValues = (key) => {
        const unique = new Set(data.map(item => item[key]));
        return Array.from(unique).sort();
    };

    // Toggle filter selection
    const toggleFilter = (key, value) => {
        setFilters(prev => {
            const current = prev[key] || [];
            const updated = current.includes(value)
                ? current.filter(v => v !== value)
                : [...current, value];

            // If empty, remove the key entirely
            if (updated.length === 0) {
                const { [key]: _, ...rest } = prev;
                return rest;
            }
            return { ...prev, [key]: updated };
        });
        setCurrentPage(1); // Reset to page 1 on filter change
    };

    const setCurrentPage = (page) => {
        handlePageChange(page);
    };

    const clearFilter = (key) => {
        setFilters(prev => {
            const { [key]: _, ...rest } = prev;
            return rest;
        });
        setLikeFilters(prev => {
            const { [key]: _, ...rest } = prev;
            return rest;
        });
        setLikeFilterTypes(prev => {
            const { [key]: _, ...rest } = prev;
            return rest;
        });
        setCurrentPage(1);
    };

    const handleLikeFilterChange = (key, value) => {
        setLikeFilters(prev => {
            if (!value) {
                const { [key]: _, ...rest } = prev;
                return rest;
            }
            return { ...prev, [key]: value };
        });
        setCurrentPage(1);
    };

    const handleLikeFilterTypeChange = (key, type) => {
        setLikeFilterTypes(prev => ({ ...prev, [key]: type }));
        setCurrentPage(1);
    };

    // --- Sort Logic ---
    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        } else if (sortConfig && sortConfig.key === key && sortConfig.direction === 'descending') {
            setSortConfig(null); // Toggle off (Clear sort)
            return;
        }
        setSortConfig({ key, direction });
    };

    // --- Memoized Data Processor ---
    const processedData = useMemo(() => {
        let filtered = [...data];

        // 1. Filtering (Exact Match Checkboxes)
        Object.keys(filters).forEach(key => {
            if (filters[key].length > 0) {
                filtered = filtered.filter(item => filters[key].includes(item[key]));
            }
        });

        // 1.5 Filtering (LIKE / Substring Search)
        Object.keys(likeFilters).forEach(key => {
            const searchVal = likeFilters[key];
            const searchType = likeFilterTypes[key] || 'contains';
            if (searchVal) {
                filtered = filtered.filter(item => {
                    const itemVal = String(item[key] || '').toLowerCase();
                    const target = searchVal.toLowerCase();
                    if (searchType === 'startsWith') return itemVal.startsWith(target);
                    if (searchType === 'endsWith') return itemVal.endsWith(target);
                    return itemVal.includes(target);
                });
            }
        });

        // 2. Sorting
        if (sortConfig) {
            filtered.sort((a, b) => {
                if (a[sortConfig.key] < b[sortConfig.key]) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (a[sortConfig.key] > b[sortConfig.key]) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }

        return filtered;
    }, [data, filters, sortConfig]);

    // --- Pagination Logic ---
    const totalPages = Math.ceil(processedData.length / pageSize);
    const paginatedData = processedData.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize
    );

    // --- Summation Logic ---
    const totals = columns.reduce((acc, col) => {
        if (col.isNumeric) {
            acc[col.key] = processedData.reduce((sum, item) => sum + (Number(item[col.key]) || 0), 0);
        }
        return acc;
    }, {});


    // Calculate cumulative left offsets for frozen columns
    let currentLeft = 0;
    const stickyStyles = {};
    columns.forEach(col => {
        if (frozenColumns.includes(col.key)) {
            stickyStyles[col.key] = {
                position: 'sticky',
                left: currentLeft,
                zIndex: 20,
            };
            currentLeft += columnWidths[col.key] || 140;
        }
    });
    const lastFrozenKey = frozenColumns.length > 0 ? frozenColumns[frozenColumns.length - 1] : null;

    return (
        <div className={cn("bg-white rounded-2xl border border-slate-200 flex flex-col relative w-full shadow-sm", className)} style={{ height: maxHeight }}>

            {/* Toolbar */}
            <div className="p-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/50 rounded-t-2xl">
                <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-500">
                        <span className="font-semibold text-slate-700">{processedData.length}</span> records
                    </span>
                    <div className="relative flex items-center">
                        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                            <Search size={14} className="text-slate-400" />
                        </div>
                        <input 
                            type="text" 
                            placeholder="ค้นหาชื่อ Column..." 
                            value={columnSearchKeyword}
                            onChange={e => {
                                setColumnSearchKeyword(e.target.value);
                                setSearchMatchIndex(0);
                                if (!e.target.value) setHighlightedColumn(null);
                            }}
                            onKeyDown={e => {
                                if (e.key === 'Enter') executeColumnSearch();
                            }}
                            className="block w-48 pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-700"
                        />
                    </div>
                </div>
                <div>
                    <button 
                        onClick={handleExportExcel}
                        className="flex items-center gap-2 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg shadow-sm transition-colors"
                    >
                        <Download size={14} />
                        Export Excel
                    </button>
                </div>
            </div>

            {/* Scrollable Table Wrapper */}
            <div ref={scrollContainerRef} className="overflow-x-auto flex-1 min-h-0 custom-scrollbar" style={{ overflowY: 'auto' }}>
                <table
                    className="text-left border-collapse text-slate-800 h-full"
                    style={{ minWidth: '900px', tableLayout: 'fixed', width: '100%' }}
                >
                    <colgroup>
                        {columns.map(col => (
                            <col key={col.key} style={{ width: `${columnWidths[col.key] || 140}px` }} />
                        ))}
                    </colgroup>

                    <thead className="sticky top-0 z-10">
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                            {columns.map((col, visualIndex) => (
                                <th
                                    key={col.key}
                                    ref={el => thRefs.current[col.key] = el}
                                    className={cn(
                                        "p-0 font-semibold relative group select-none transition-colors duration-300",
                                        col.align === 'center' ? "text-center" : col.align === 'right' ? "text-right" : "text-left",
                                        dragOverIndex === visualIndex && "bg-indigo-50 outline outline-2 outline-indigo-400 outline-offset-[-2px]",
                                        highlightedColumn === col.key && "bg-indigo-100",
                                        frozenColumns.includes(col.key) ? "bg-slate-50" : "bg-transparent"
                                    )}
                                    style={{ 
                                        width: `${columnWidths[col.key] || 140}px`, 
                                        position: stickyStyles[col.key] ? 'sticky' : 'relative',
                                        left: stickyStyles[col.key]?.left,
                                        top: stickyStyles[col.key] ? 0 : undefined,
                                        zIndex: stickyStyles[col.key] ? 30 : undefined,
                                        overflow: 'visible',
                                        boxShadow: col.key === lastFrozenKey ? '4px 0 8px -4px rgba(0,0,0,0.1)' : undefined
                                    }}
                                    draggable={!frozenColumns.includes(col.key)}
                                    onDragStart={e => handleDragStart(e, visualIndex)}
                                    onDragEnd={handleDragEnd}
                                    onDragOver={e => handleDragOver(e, visualIndex)}
                                    onDrop={e => handleDrop(e, visualIndex)}
                                >
                                    {/* Column header content */}
                                    <div className={cn(
                                        "flex items-center gap-1 px-3 py-3 whitespace-nowrap",
                                        col.align === 'center' ? "justify-center" : col.align === 'right' ? "justify-end" : ""
                                    )}>
                                        {/* Drag Handle Icon */}
                                        <span
                                            className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing flex-shrink-0 transition-colors"
                                            title="Drag to reorder"
                                        >
                                            <GripVertical size={13} />
                                        </span>

                                        {/* Sort trigger */}
                                        <span
                                            onClick={() => requestSort(col.key)}
                                            className="cursor-pointer hover:text-slate-800 transition-colors flex items-center gap-1 min-w-0 flex-1 overflow-hidden"
                                        >
                                            <span 
                                                className="truncate select-text"
                                                onDoubleClick={(e) => {
                                                    e.stopPropagation();
                                                    const selection = window.getSelection();
                                                    const range = document.createRange();
                                                    range.selectNodeContents(e.currentTarget);
                                                    selection.removeAllRanges();
                                                    selection.addRange(range);
                                                }}
                                            >
                                                {col.label}
                                            </span>
                                            {sortConfig?.key === col.key ? (
                                                sortConfig.direction === 'ascending'
                                                    ? <ArrowUp size={14} className="text-slate-600 flex-shrink-0" />
                                                    : <ArrowDown size={14} className="text-slate-600 flex-shrink-0" />
                                            ) : (
                                                <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-50 flex-shrink-0" />
                                            )}
                                        </span>

                                        {/* Pin Trigger */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setFrozenColumns(prev => 
                                                    prev.includes(col.key) ? prev.filter(k => k !== col.key) : [...prev, col.key]
                                                );
                                            }}
                                            className={cn(
                                                "p-1 flex-shrink-0 rounded hover:bg-slate-200 transition-colors",
                                                frozenColumns.includes(col.key) ? "text-indigo-600 opacity-100" : "text-slate-400 opacity-0 group-hover:opacity-100"
                                            )}
                                        >
                                            <Pin size={13} fill={frozenColumns.includes(col.key) ? "currentColor" : "none"} />
                                        </button>

                                        {/* Filter Trigger */}
                                        <div className="relative flex-shrink-0">
                                            <button
                                                onClick={() => {
                                                    const isOpen = filterOpen === col.key;
                                                    setFilterOpen(isOpen ? null : col.key);
                                                }}
                                                className={cn(
                                                    "p-1 rounded hover:bg-slate-200 transition-colors",
                                                    (filters[col.key] || likeFilters[col.key]) ? "text-indigo-600" : "text-slate-400 opacity-0 group-hover:opacity-100 placeholder-opacity-100"
                                                )}
                                                style={{ opacity: filterOpen === col.key || filters[col.key] || likeFilters[col.key] ? 1 : undefined }}
                                            >
                                                <Filter size={13} fill={(filters[col.key] || likeFilters[col.key]) ? "currentColor" : "none"} />
                                            </button>

                                            {/* Filter Dropdown */}
                                            {filterOpen === col.key && (
                                                <>
                                                    <div
                                                        className="fixed inset-0 z-40"
                                                        onClick={() => setFilterOpen(null)}
                                                    />
                                                    <div className={cn(
                                                        "absolute top-full mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 z-50 p-3 animate-fade-in text-slate-800",
                                                        columns.indexOf(col) > columns.length - 2 ? "right-0" : "left-0"
                                                    )}>
                                                        <div className="flex justify-between items-center mb-3">
                                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Filter {col.label}</span>
                                                            {(filters[col.key] || likeFilters[col.key]) && (
                                                                <button
                                                                    onClick={() => clearFilter(col.key)}
                                                                    className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1 font-medium"
                                                                >
                                                                    Clear <X size={12} />
                                                                </button>
                                                            )}
                                                        </div>

                                                        <div className="mb-3 space-y-2">
                                                            <div className="flex bg-slate-100 p-0.5 rounded-lg mb-2">
                                                                {['startsWith', 'contains', 'endsWith'].map(type => (
                                                                    <button
                                                                        key={type}
                                                                        onClick={() => handleLikeFilterTypeChange(col.key, type)}
                                                                        className={cn(
                                                                            "flex-1 text-[10px] uppercase font-bold py-1 px-2 rounded-md transition-all",
                                                                            (likeFilterTypes[col.key] || 'contains') === type
                                                                                ? "bg-white text-indigo-600 shadow-sm"
                                                                                : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                                                                        )}
                                                                    >
                                                                        {type === 'startsWith' ? 'Start' : type === 'endsWith' ? 'End' : 'Any'}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                            <input
                                                                type="text"
                                                                placeholder={
                                                                    (likeFilterTypes[col.key] || 'contains') === 'startsWith' ? `Starts with "value"...` :
                                                                        (likeFilterTypes[col.key] || 'contains') === 'endsWith' ? `Ends with "value"...` :
                                                                            `Contains "value"...`
                                                                }
                                                                value={likeFilters[col.key] || ''}
                                                                onChange={(e) => handleLikeFilterChange(col.key, e.target.value)}
                                                                className="w-full text-sm p-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-slate-800 transition-all placeholder:text-slate-400"
                                                                autoFocus
                                                            />
                                                        </div>

                                                        <div className="max-h-48 overflow-y-auto space-y-1 custom-scrollbar pt-2 border-t border-slate-100">
                                                            {getUniqueValues(col.key)
                                                                .filter(val => {
                                                                    const searchVal = likeFilters[col.key];
                                                                    if (!searchVal) return true;
                                                                    const itemVal = String(val || '').toLowerCase();
                                                                    const target = searchVal.toLowerCase();
                                                                    const searchType = likeFilterTypes[col.key] || 'contains';
                                                                    if (searchType === 'startsWith') return itemVal.startsWith(target);
                                                                    if (searchType === 'endsWith') return itemVal.endsWith(target);
                                                                    return itemVal.includes(target);
                                                                })
                                                                .map(val => (
                                                                    <label key={val} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 rounded-lg cursor-pointer text-sm text-slate-700 transition-colors">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={filters[col.key]?.includes(val) || false}
                                                                            onChange={() => toggleFilter(col.key, val)}
                                                                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                                                                        />
                                                                        <span className="truncate">{val == null ? <em className="text-slate-400">(Empty)</em> : val}</span>
                                                                    </label>
                                                                ))}
                                                            {getUniqueValues(col.key).filter(val => {
                                                                const searchVal = likeFilters[col.key];
                                                                if (!searchVal) return true;
                                                                const itemVal = String(val || '').toLowerCase();
                                                                const target = searchVal.toLowerCase();
                                                                const searchType = likeFilterTypes[col.key] || 'contains';
                                                                if (searchType === 'startsWith') return itemVal.startsWith(target);
                                                                if (searchType === 'endsWith') return itemVal.endsWith(target);
                                                                return itemVal.includes(target);
                                                            }).length === 0 && (
                                                                    <div className="text-xs text-slate-500 text-center py-4">No matches found</div>
                                                                )}
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* ── Resize Handle ── */}
                                    <div
                                        onMouseDown={e => handleResizeMouseDown(e, col.key)}
                                        className="absolute top-0 right-0 h-full w-2 cursor-col-resize z-20 flex items-center justify-center group/resize"
                                        title="Drag to resize column"
                                        style={{ touchAction: 'none' }}
                                    >
                                        <div className="w-0.5 h-5 bg-slate-300 rounded-full opacity-0 group-hover/resize:opacity-100 group-hover:opacity-60 transition-opacity" />
                                    </div>

                                    {/* Drop indicator line on left edge when dragging over */}
                                    {dragOverIndex === visualIndex && (
                                        <div className="absolute left-0 top-0 h-full w-0.5 bg-indigo-500 z-30 pointer-events-none" />
                                    )}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {paginatedData.length > 0 ? (
                            paginatedData.map((row, index) => (
                                <tr key={index} className="hover:bg-slate-50 transition-colors">
                                    {columns.map(col => (
                                        <td
                                            key={col.key}
                                            className={cn(
                                                "px-3 py-3 text-sm text-slate-800",
                                                col.isNumeric && "font-mono",
                                                col.align === 'center' ? "text-center" : col.align === 'right' ? "text-right" : "text-left",
                                                frozenColumns.includes(col.key) && "bg-white"
                                            )}
                                            style={{
                                                width: `${columnWidths[col.key] || 140}px`,
                                                maxWidth: `${columnWidths[col.key] || 140}px`,
                                                overflow: 'hidden',
                                                position: stickyStyles[col.key] ? 'sticky' : undefined,
                                                left: stickyStyles[col.key]?.left,
                                                zIndex: stickyStyles[col.key] ? 20 : undefined,
                                                boxShadow: col.key === lastFrozenKey ? '4px 0 8px -4px rgba(0,0,0,0.1)' : undefined
                                            }}
                                        >
                                            {col.render
                                                ? col.render(row[col.key], row)
                                                : (typeof row[col.key] === 'object' && row[col.key] !== null
                                                    ? JSON.stringify(row[col.key])
                                                    : row[col.key])
                                            }
                                        </td>
                                    ))}
                                </tr>
                            ))

                        ) : (
                            <tr>
                                <td colSpan={columns.length} className="p-8 text-center text-slate-500">
                                    No results found matching your filters.
                                </td>
                            </tr>
                        )}
                        {/* Spacer to push tfoot down */}
                        <tr style={{ height: '100%' }}>
                            <td colSpan={columns.length} className="border-none p-0"></td>
                        </tr>
                    </tbody>

                    {/* Summation Footer */}
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200 sticky bottom-0 z-10">
                        <tr>
                            {columns.map(col => (
                                <td
                                    key={col.key}
                                    className={cn(
                                        "px-3 py-3 text-sm font-bold text-slate-800",
                                        col.align === 'center' ? "text-center" : col.align === 'right' ? "text-right" : "text-left",
                                        frozenColumns.includes(col.key) && "bg-slate-50"
                                    )}
                                    style={{
                                        position: stickyStyles[col.key] ? 'sticky' : undefined,
                                        left: stickyStyles[col.key]?.left,
                                        bottom: stickyStyles[col.key] ? 0 : undefined,
                                        zIndex: stickyStyles[col.key] ? 20 : undefined,
                                        boxShadow: col.key === lastFrozenKey ? '4px 0 8px -4px rgba(0,0,0,0.1)' : undefined
                                    }}
                                >
                                    {col.isNumeric ? (
                                        <div className={cn("flex flex-col", col.align === 'center' ? "items-center" : col.align === 'right' ? "items-end" : "")}>
                                            <span className="text-[10px] uppercase text-slate-500 tracking-wide">Total</span>
                                            {totals[col.key].toLocaleString()}
                                        </div>
                                    ) : (
                                        (col.primary || (!columns.some(c => c.primary) && columns.indexOf(col) === 0)) && (
                                            <span className="text-xs text-slate-500 font-normal">Total {processedData.length} records</span>
                                        )
                                    )}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* Pagination Controls */}
            <div className="border-t border-slate-200 p-4 flex items-center justify-between bg-slate-50 rounded-b-2xl">
                <div className="flex flex-col">
                    <span className="text-sm font-semibold text-slate-700">
                        Page {currentPage} of {totalPages === 0 ? 1 : totalPages}
                    </span>
                    <span className="text-[11px] text-slate-500">
                        Showing {processedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, processedData.length)} of {processedData.length} records
                    </span>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => handlePageChange(1)}
                        disabled={currentPage === 1}
                        className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-slate-600 border border-transparent transition-all"
                        title="First Page"
                    >
                        <ChevronsLeft size={20} />
                    </button>
                    <button
                        onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                        className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-slate-600 border border-transparent transition-all"
                        title="Previous Page"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        // Simple pagination logic to show limited pages
                        let p = i + 1;
                        if (totalPages > 5 && currentPage > 3) {
                            p = currentPage - 2 + i;
                            // Adjust if we are near the end
                            if (p > totalPages - 4) {
                                p = totalPages - 4 + i;
                            }
                        }
                        if (p > totalPages || p < 1) return null;

                        return (
                            <button
                                key={p}
                                onClick={() => handlePageChange(p)}
                                className={cn(
                                    "w-8 h-8 rounded-lg text-sm font-medium transition-colors",
                                    currentPage === p
                                        ? "bg-indigo-600 text-white shadow-md"
                                        : "text-slate-600 hover:bg-slate-200"
                                )}
                            >
                                {p}
                            </button>
                        );
                    })}
                    <button
                        onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage === totalPages}
                        className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-slate-600 border border-transparent transition-all"
                        title="Next Page"
                    >
                        <ChevronRight size={20} />
                    </button>
                    <button
                        onClick={() => handlePageChange(totalPages)}
                        disabled={currentPage === totalPages}
                        className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-slate-600 border border-transparent transition-all"
                        title="Last Page"
                    >
                        <ChevronsRight size={20} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AdvancedTable;
