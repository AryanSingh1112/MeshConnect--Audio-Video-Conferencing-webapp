import Link from "next/link";
import Image from "next/image";
import PropTypes from "prop-types";

const MeetingCard = ({ title, image, roomId }) => {
  return (
        <Link href={`/events/${roomId}`} id="event-card">
            <Image src={image} alt={title} width={410} height={300} className="poster" />

            <p className="title">{title}</p>

            <div className="datetime">
                <div>
                    <p>{roomId}</p>
                </div>

            </div>
        </Link>
    )
}

MeetingCard.propTypes = {
  title: PropTypes.string.isRequired,
  image: PropTypes.string.isRequired,
  roomId: PropTypes.string.isRequired,
};

export default MeetingCard;
