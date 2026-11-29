import PropTypes from 'prop-types';
import useCountUp from '../useCountUp';

/** Renders a number that counts up to its value, formatted by `format`. */
function AnimatedNumber({ value, format }) {
  const current = useCountUp(value);
  return <>{format(current)}</>;
}

AnimatedNumber.propTypes = {
  value: PropTypes.number,
  format: PropTypes.func.isRequired,
};

export default AnimatedNumber;
