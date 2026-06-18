import { configureStore } from '@reduxjs/toolkit';
import formReducer from './formSlice';
import traceReducer from './traceSlice';
import { linkageMiddleware } from './middleware';

export const store = configureStore({
  reducer: {
    form: formReducer,
    trace: traceReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(linkageMiddleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export { formActions } from './formSlice';
export { traceActions } from './traceSlice';
export { setEngineInstances, removeEngineInstances, createCascadeAction } from './middleware';
export type { CascadeContext } from './middleware';
