import React, { useLayoutEffect, useState } from 'react';
import { LinearProgress } from '@mui/material';
import axios from 'axios';
import api from '../../api/axiosInstance';

// A single delayed indicator covers overlapping requests, including cancellations and errors.
export default function RequestProgress() {
  const [visible,setVisible] = useState(false);
  useLayoutEffect(() => {
    const pending = new Set();
    let timer;
    const finish = config => {
      if (!pending.delete(config) || pending.size) return;
      clearTimeout(timer);
      setVisible(false);
    };
    const cleanups = [api,axios].map(client => {
      const request = client.interceptors.request.use(config => {
        if (!pending.size) timer = setTimeout(() => setVisible(true),250);
        pending.add(config);
        return config;
      });
      const response = client.interceptors.response.use(result => {
        finish(result.config);
        return result;
      },err => {
        finish(err.config);
        return Promise.reject(err);
      });
      return () => {
        client.interceptors.request.eject(request);
        client.interceptors.response.eject(response);
      };
    });
    return () => { clearTimeout(timer); cleanups.forEach(fn=>fn()); };
  },[]);
  return visible ? <LinearProgress aria-label="Request in progress" sx={{position:'fixed',top:0,left:0,right:0,zIndex:2000,height:3}} /> : null;
}
