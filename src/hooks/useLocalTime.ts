import { useEffect, useState } from 'react';

/** Live clock for a given IANA timezone, formatted in Indonesian style. */
export function useLocalTime(timeZone = 'Asia/Jakarta'): string {
  const [time, setTime] = useState('--.--.--');

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat('id-ID', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    const update = () => setTime(formatter.format(new Date()).replace(/:/g, '.'));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [timeZone]);

  return time;
}
