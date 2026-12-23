//go:build !linux

package sandbox

// Apply is a no-op outside Linux.
func Apply(opts Options) (Report, error) {
	if opts.Log != nil {
		opts.Log.Warn("sandbox: not supported on this operating system")
	}
	return Report{}, nil
}

// LandlockABI always returns 0 outside Linux.
func LandlockABI() int { return 0 }

// Chown does nothing outside Linux.
func Chown(dir, name, group string) error { return nil }
