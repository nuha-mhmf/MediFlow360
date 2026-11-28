export const formatTime = (dateStr) => {
  if (!dateStr) return '--';
  return new Date(dateStr).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '--';
  return new Date(dateStr).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
};

export const formatWaitTime = (minutes, isDoctorAvailable = true) => {
  if (isDoctorAvailable === false) return 'Paused (Doctor Away)';
  if (minutes === null || minutes === undefined) return '--';
  if (minutes <= 0) return 'Next Up (< 2 min)';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
};
