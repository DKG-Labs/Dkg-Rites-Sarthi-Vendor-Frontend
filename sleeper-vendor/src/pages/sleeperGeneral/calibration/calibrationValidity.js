/** Validity of one item from its calibration due date (YYYY-MM-DD). */
export const getValidityStatus = (dueDate) => {
    if (!dueDate) return '';
    const due = new Date(dueDate);
    if (isNaN(due)) return '';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.floor((due - today) / 86400000);
    if (days < 0) return 'Expired';
    if (days <= 30) return 'Due Soon';
    return 'Valid';
};
